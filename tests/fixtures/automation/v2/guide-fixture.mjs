// Copyright (c) Microsoft Corporation. Licensed under the MIT license.
// Synthetic declarations only, never actual model output or authenticated review.
import { readFileSync } from "node:fs";
import { artifactHash } from "../../../../scripts/automation/contracts.mjs";
import {
  prepareAudienceAssessmentTask, prepareAudienceGuideTask, evaluateAudienceGuides,
} from "../../../../scripts/automation/audience-generation.mjs";

export function audienceFixture() {
  const legacy = JSON.parse(readFileSync(new URL("../catalog.v1.json", import.meta.url), "utf8"));
  const first = legacy.instances[0];
  const catalog = {
    schemaVersion: 2, event: legacy.event, provenance: legacy.provenance,
    sessions: [
      { id: first.sessionId, code: first.code, title: first.title, description: first.description, officialUrl: first.officialUrl },
      { id: "session-2", code: "DEV102", title: "Test a lean delivery pipeline", description: "Evaluate release gates and delivery feedback.", officialUrl: null },
    ],
    occurrences: [
      { id: first.id, sessionId: first.sessionId, start: first.start, end: first.end, status: first.status, attendance: first.attendance },
      { id: "occurrence-2", sessionId: "session-2", start: "2027-03-14T11:00:00Z", end: "2027-03-14T12:00:00Z", status: "scheduled", attendance: structuredClone(first.attendance) },
    ],
  };
  const audienceRegistry = {
    schemaVersion: 2, audiences: [
      { id: "startup", slug: "startups", label: "Startups", version: "1.0.0", rubric: "Practical product validation and small-team delivery." },
      { id: "digital-native", slug: "digital-natives", label: "Digital natives", version: "1.0.0", rubric: "Platform engineering and reliability at scale." },
    ],
  };
  const config = {
    modelId: "synthetic-no-model", modelConfigHash: "b".repeat(64),
    rubricVersion: "2.0.0", promptVersion: "2.0.0",
    maxCharsPerChunk: 10000, maxChunks: 100, maxTotalChars: 200000, maxRevisions: 3,
  };
  const assessmentTask = prepareAudienceAssessmentTask(catalog, audienceRegistry, config);
  const assessment = {
    schemaVersion: 2, eventId: catalog.event.id,
    ...Object.fromEntries(["catalogHash", "evidenceHash", "audienceHash", "promptVersion", "model", "config"]
      .map((key) => [key, assessmentTask[key]])),
    taskHash: artifactHash(assessmentTask),
    audiences: audienceRegistry.audiences.map((audience) => ({
      audienceId: audience.id, result: audience.id === "startup" ? "matched" : "no-fit",
      reason: "Synthetic evidence-specific assessment, not an actual quality benchmark.",
      sessions: catalog.sessions.map((session) => ({
        sessionId: session.id, fit: audience.id === "startup" ? "strong" : "none",
        reason: "Synthetic small-team decision example, not a model judgment.",
        supportingUrls: [session.officialUrl ?? catalog.provenance.sourceUrl],
      })),
    })),
  };
  const authorizedTask = prepareAudienceGuideTask(catalog, audienceRegistry, assessment, config);
  const proposal = {
    schemaVersion: 2, eventId: catalog.event.id,
    ...Object.fromEntries(["catalogHash", "evidenceHash", "audienceHash", "assessmentHash", "rubricVersion", "promptVersion", "model", "coveredSessionIds"]
      .map((key) => [key, authorizedTask[key]])),
    taskHash: artifactHash(authorizedTask),
    guides: [{
      id: "lean-delivery", audienceId: "startup", name: "Synthetic lean delivery guide",
      fit: "Small engineering teams", outcome: "Choose and test one reliable release path.",
      planning: "itinerary",
      steps: catalog.sessions.map((session, index) => ({
        sessionId: session.id, occurrenceId: catalog.occurrences[index].id,
        stage: "Evaluate a delivery decision",
        why: "Use the described failure scenarios and release gates to assess a small team's approach.",
        takeaway: "Write an explicit failure condition and release gate.",
      })),
    }],
  };
  const evaluation = {
    schemaVersion: 2, eventId: catalog.event.id,
    ...Object.fromEntries(["catalogHash", "evidenceHash", "audienceHash", "assessmentHash", "rubricVersion", "promptVersion", "model", "config"]
      .map((key) => [key, authorizedTask[key]])),
    proposalHash: artifactHash(proposal), taskHash: artifactHash(authorizedTask),
    audienceRegistry, assessment,
    guides: proposal.guides.map((guide) => ({
      guideId: guide.id, critique: "Synthetic independent critique declaration only.",
      attendanceNote: "Times are synthetic; no travel or seat availability is established.",
      sequenceNote: "Explicit occurrence choices do not overlap at the configured zero-minute interval.",
      scores: Object.fromEntries(Object.keys(authorizedTask.qualityCriteria).map((criterion) =>
        [criterion, { score: 2, explanation: "Synthetic passing declaration for deterministic gate tests only." }])),
      coverage: catalog.sessions.map((session) => ({
        sessionId: session.id, decision: "selected", reason: "Synthetic selection coverage.",
        supportingUrls: [session.officialUrl ?? catalog.provenance.sourceUrl],
      })),
      findings: [], revisions: [{
        round: 0, proposalHash: artifactHash(proposal),
        critique: "Synthetic initial critique.", changes: "Synthetic fixture has no revisions.",
      }],
    })),
  };
  const report = evaluateAudienceGuides(catalog, proposal, evaluation);
  const approval = {
    schemaVersion: 2, decision: "approved", eventId: catalog.event.id,
    ...Object.fromEntries(["catalogHash", "evidenceHash", "audienceHash", "assessmentHash", "proposalHash", "evaluationHash", "taskHash"]
      .map((key) => [key, report[key]])),
    approvedBy: "synthetic-test-attestation", approvedAt: "2026-12-08T15:00:00Z",
  };
  return { catalog, audienceRegistry, config, assessment, authorizedTask, proposal, evaluation, approval };
}

export function rebindAudienceFixture(fixture) {
  const assessmentTask = prepareAudienceAssessmentTask(fixture.catalog, fixture.audienceRegistry, fixture.config);
  Object.assign(fixture.assessment, {
    ...Object.fromEntries(["catalogHash", "evidenceHash", "audienceHash", "promptVersion", "model", "config"]
      .map((key) => [key, assessmentTask[key]])), taskHash: artifactHash(assessmentTask),
  });
  fixture.authorizedTask = prepareAudienceGuideTask(
    fixture.catalog, fixture.audienceRegistry, fixture.assessment, fixture.config,
  );
  const fields = ["catalogHash", "evidenceHash", "audienceHash", "assessmentHash", "rubricVersion", "promptVersion", "model"];
  Object.assign(fixture.proposal, Object.fromEntries(fields.map((key) => [key, fixture.authorizedTask[key]])),
    { coveredSessionIds: fixture.authorizedTask.coveredSessionIds, taskHash: artifactHash(fixture.authorizedTask) });
  Object.assign(fixture.evaluation, Object.fromEntries(fields.map((key) => [key, fixture.authorizedTask[key]])), {
    config: fixture.authorizedTask.config, audienceRegistry: fixture.audienceRegistry, assessment: fixture.assessment,
    taskHash: artifactHash(fixture.authorizedTask), proposalHash: artifactHash(fixture.proposal),
  });
  for (const guide of fixture.evaluation.guides) guide.revisions.at(-1).proposalHash = artifactHash(fixture.proposal);
  const report = evaluateAudienceGuides(fixture.catalog, fixture.proposal, fixture.evaluation);
  for (const key of ["catalogHash", "evidenceHash", "audienceHash", "assessmentHash", "proposalHash", "evaluationHash", "taskHash"]) {
    fixture.approval[key] = report[key];
  }
  return fixture;
}
