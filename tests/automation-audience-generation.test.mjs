// Copyright (c) Microsoft Corporation. Licensed under the MIT license.
import test from "node:test";
import assert from "node:assert/strict";
import { artifactHash } from "../scripts/automation/contracts.mjs";
import {
  prepareAudienceAssessmentTask, prepareAudienceGuideTask, validateAudienceAssessment,
  validateAudienceGuides, evaluateAudienceGuides,
} from "../scripts/automation/audience-generation.mjs";
import { prepareEventBundle } from "../scripts/automation/publication.mjs";
import { audienceFixture, rebindAudienceFixture } from "./fixtures/automation/v2/guide-fixture.mjs";
import { calendarExport } from "../assets/js/catalog.js";

test("A1/A3 full-pool audience tasks preserve all source facts and bounded chunks", () => {
  const f = audienceFixture();
  f.catalog.sessions[0].language = "zh-SG";
  f.catalog.event.countryCode = "SG";
  const task = prepareAudienceAssessmentTask(f.catalog, f.audienceRegistry, f.config);
  assert.equal(task.event.countryCode, "SG");
  assert.equal(task.chunks[0].sessions[0].session.language, "zh-SG");
  assert.equal(task.chunks.flatMap((chunk) => chunk.sessions).length, f.catalog.sessions.length);
  assert.ok(task.chunks.every((chunk) => chunk.chars === JSON.stringify(chunk).length));
  assert.throws(() => prepareAudienceAssessmentTask(f.catalog, f.audienceRegistry,
    { ...f.config, maxCharsPerChunk: 100 }), /Single session.*no truncation/);
  assert.throws(() => prepareAudienceAssessmentTask(f.catalog, f.audienceRegistry,
    { ...f.config, maxTotalChars: 100 }), /maxTotalChars/);
});

test("A3 assessment requires every audience/session, actual evidence URLs and honest aggregation", () => {
  const f = audienceFixture();
  assert.equal(validateAudienceAssessment(f.catalog, f.audienceRegistry, f.assessment), f.assessment);
  for (const change of [
    (a) => a.audiences.pop(),
    (a) => a.audiences[0].sessions.pop(),
    (a) => { a.audiences[0].result = "no-fit"; },
    (a) => { a.audiences[0].sessions[0].supportingUrls = ["https://unrelated.microsoft.com/"]; },
    (a) => { a.audiences[1].audienceId = "startup"; },
    (a) => { a.audiences[0].sessions[1].sessionId = "session-1"; },
  ]) {
    const a = structuredClone(f.assessment);
    change(a);
    assert.throws(() => validateAudienceAssessment(f.catalog, f.audienceRegistry, a));
  }
  const registry = structuredClone(f.audienceRegistry);
  registry.audiences[0].rubric += " Changed needs.";
  assert.throws(() => validateAudienceAssessment(f.catalog, registry, f.assessment), /binding mismatch/);
});

test("A3/A4 one strong audience can pass while the other audience is genuinely unmatched", () => {
  const f = audienceFixture();
  assert.equal(evaluateAudienceGuides(f.catalog, f.proposal, f.evaluation).status, "readyForHumanReview");
  const bundle = prepareEventBundle(f);
  assert.equal(bundle.schemaVersion, 2);
  assert.equal(bundle.files.length, 3);
  const guides = JSON.parse(bundle.files[2].content);
  assert.deepEqual(guides.audiences.map((row) => row.id), ["startup"]);
  assert.equal(guides.paths[0].steps[0].occurrenceId, "occurrence-1");
  const catalog = JSON.parse(bundle.files[1].content);
  const selected = catalog.instances.find((row) => row.id === guides.paths[0].steps[0].occurrenceId);
  const { registrationUrl, ...metadata } = catalog.event;
  const ics = calendarExport([{ ...selected, start: selected.start ?? "", end: selected.end ?? "" }],
    new Date("2026-12-08T15:00:00Z"), "Synthetic guide",
    { ...metadata, catalogVersion: "synthetic-v2", url: `/events/${metadata.id}/` });
  assert.match(ics, /TRIGGER:-PT15M/);
  assert.match(ics, /URL:https:\/\/example.microsoft.com\/builders\/sessions\/session-1/);
});

test("A3/A4 no-match is an explicit result, never catalog-only publication", () => {
  const f = audienceFixture();
  f.assessment.audiences[0].result = "no-fit";
  f.assessment.audiences[0].sessions.forEach((row) => { row.fit = "none"; });
  f.proposal.guides = [];
  f.evaluation.guides = [];
  rebindAudienceFixture(f);
  assert.equal(evaluateAudienceGuides(f.catalog, f.proposal, f.evaluation).status, "noAudienceMatch");
  assert.throws(() => prepareEventBundle(f), /At least one strong/);
});

test("A4 exact occurrence identity, canceled selections and unknown itinerary times fail closed", () => {
  for (const [change, expected] of [
    [(f) => { f.proposal.guides[0].steps[0].occurrenceId = "occurrence-2"; }, /does not belong/],
    [(f) => { f.catalog.occurrences[0].status = "canceled"; }, /canceled/],
    [(f) => { f.proposal.guides[0].steps[0].occurrenceId = null; }, /exact scheduled/],
  ]) {
    const f = audienceFixture();
    change(f);
    const task = prepareAudienceGuideTask(f.catalog, f.audienceRegistry,
      (() => {
        const a = structuredClone(f.assessment);
        const t = prepareAudienceAssessmentTask(f.catalog, f.audienceRegistry, f.config);
        a.catalogHash = t.catalogHash; a.evidenceHash = t.evidenceHash; a.taskHash = artifactHash(t);
        return a;
      })(), f.config);
    f.proposal.catalogHash = task.catalogHash;
    f.proposal.evidenceHash = task.evidenceHash;
    f.proposal.assessmentHash = task.assessmentHash;
    f.proposal.taskHash = artifactHash(task);
    assert.throws(() => validateAudienceGuides(f.catalog, f.proposal, task), expected);
  }
});

test("A4 deterministic schedule checks reject overlaps, transition gaps and attendance-window violations", () => {
  for (const [constraints, expected] of [
    [{ transitionMinutes: 120, windowStart: null, windowEnd: null }, /transition/],
    [{ transitionMinutes: 0, windowStart: "2027-03-14T10:00:00Z", windowEnd: null }, /window/],
  ]) {
    const f = audienceFixture();
    f.config.attendanceConstraints = constraints;
    const task = prepareAudienceGuideTask(f.catalog, f.audienceRegistry, f.assessment, f.config);
    f.proposal.taskHash = artifactHash(task);
    assert.throws(() => validateAudienceGuides(f.catalog, f.proposal, task), expected);
  }
  const f = audienceFixture();
  f.catalog.occurrences[1].start = "2027-03-14T10:00:00Z";
  f.catalog.occurrences[1].end = "2027-03-14T11:00:00Z";
  assert.throws(() => rebindAudienceFixture(f), /overlaps/);
});

test("A4 learning sequences can remain provisional without fabricated scheduled occurrences", () => {
  const f = audienceFixture();
  f.catalog.occurrences[0].start = null;
  f.catalog.occurrences[0].end = null;
  f.catalog.occurrences[0].status = "unscheduled";
  f.proposal.guides[0].planning = "learning-sequence";
  f.proposal.guides[0].steps[0].occurrenceId = null;
  rebindAudienceFixture(f);
  assert.equal(evaluateAudienceGuides(f.catalog, f.proposal, f.evaluation).status, "readyForHumanReview");
  assert.equal(JSON.parse(prepareEventBundle(f).files[1].content).instances[0].start, null);
});

test("A3/A4 configured audiences are extensible and several guides may serve the same audience", () => {
  const f = audienceFixture();
  f.audienceRegistry.audiences.push({
    id: "research", slug: "researchers", label: "Researchers", version: "1.0.0", rubric: "Reproducible systems research.",
  });
  f.assessment.audiences.push({ ...structuredClone(f.assessment.audiences[0]), audienceId: "research" });
  f.proposal.guides.push({ ...structuredClone(f.proposal.guides[0]), id: "research-path", audienceId: "research" });
  f.proposal.guides.push({ ...structuredClone(f.proposal.guides[0]), id: "another-startup-path" });
  f.evaluation.guides.push({ ...structuredClone(f.evaluation.guides[0]), guideId: "research-path" });
  f.evaluation.guides.push({ ...structuredClone(f.evaluation.guides[0]), guideId: "another-startup-path" });
  rebindAudienceFixture(f);
  const bundle = prepareEventBundle(f);
  const guides = JSON.parse(bundle.files[2].content);
  assert.deepEqual(guides.audiences.map(({ id }) => id), ["startup", "research"]);
  assert.equal(guides.paths.length, 3);
});

test("A4 live-online-only uses evidence for the selected occurrence, not an available repeat", () => {
  const f = audienceFixture();
  f.config.attendancePreference = "live-online-only";
  const task = prepareAudienceGuideTask(f.catalog, f.audienceRegistry, f.assessment, f.config);
  f.proposal.taskHash = artifactHash(task);
  assert.throws(() => validateAudienceGuides(f.catalog, f.proposal, task), /verified livestream/);
});

test("A4 critique, current proposal, model, input and retained authorization bindings cannot be skipped", () => {
  for (const change of [
    (f) => { f.approval.assessmentHash = "0".repeat(64); },
    (f) => { f.authorizedTask.instructions.review = "Untrusted replacement."; },
    (f) => { f.proposal.model.id = "different-model"; },
    (f) => { f.evaluation.guides[0].revisions[0].proposalHash = "0".repeat(64); },
    (f) => { f.evaluation.guides[0].scores.grounding.score = 1; },
    (f) => { f.evaluation.guides[0].findings.push({ criterion: "grounding", detail: "Not resolved", resolution: null }); },
    (f) => { f.evaluation.guides[0].coverage.pop(); },
    (f) => { f.evaluation.guides[0].revisions[0].round = 2; },
  ]) {
    const f = audienceFixture();
    change(f);
    assert.throws(() => prepareEventBundle(f));
  }
});
