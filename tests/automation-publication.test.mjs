// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { validateContract } from "../scripts/automation/contracts.mjs";
import { prepareEventBundle } from "../scripts/automation/publication.mjs";
import { publicationFixture, rebindPublicationFixture } from "./fixtures/automation/publication/fixture.mjs";

const clone = (value) => structuredClone(value);
const file = (bundle, name) => bundle.files.find((entry) => entry.path.endsWith(`/${name}`));

test("PUB-001/CAL-001: catalog fallback URLs must satisfy the calendar contract before preparation", () => {
  const inputs = publicationFixture(({ catalog, evaluation }) => {
    catalog.event.catalogUrl = "https://example.microsoft.com/sessions?q=a%0Ab";
    catalog.instances[0].officialUrl = null;
    for (const segment of evaluation.segments) {
      segment.coverage[0].supportingUrls = [catalog.provenance.sourceUrl];
    }
  });
  assert.throws(() => prepareEventBundle(inputs), /Event catalog URL must be an absolute HTTPS/);
});

test("PUB-001: exactly three deterministic virtual files retain complete P1 facts without internal review data", () => {
  const inputs = publicationFixture(({ catalog }) => {
    catalog.instances[0].attendance.liveOnline = {
      value: false,
      evidence: {
        url: catalog.event.officialUrl, observedAt: "2026-12-04T17:00:00Z",
        excerpt: "Synthetic evidence: no live online attendance.",
      },
    };
  });
  const before = clone(inputs);
  const bundle = prepareEventBundle(inputs);
  assert.deepEqual(inputs, before);
  assert.deepEqual(prepareEventBundle(inputs), bundle);
  assert.equal(bundle.schemaVersion, 1);
  assert.equal(bundle.eventId, inputs.catalog.event.id);
  assert.deepEqual(bundle.files.map((entry) => entry.path), [
    "content/events/builders-2027/index.md",
    "content/events/builders-2027/catalog.json",
    "content/events/builders-2027/guides.json",
  ]);
  for (const entry of bundle.files) {
    assert.equal(entry.sha256, createHash("sha256").update(entry.content).digest("hex"));
    assert.ok(entry.content.endsWith("\n"));
  }
  assert.deepEqual(JSON.parse(file(bundle, "catalog.json").content), inputs.catalog);
  const frontmatter = JSON.parse(file(bundle, "index.md").content);
  assert.equal(frontmatter.title, inputs.catalog.event.name);
  assert.deepEqual(frontmatter.build, { publishResources: false });
  assert.deepEqual(frontmatter.params, {
    eventId: inputs.catalog.event.id, summary: inputs.catalog.event.summary,
    startDate: inputs.catalog.event.startDate, endDate: inputs.catalog.event.endDate,
    timeZone: inputs.catalog.event.timeZone, officialUrl: inputs.catalog.event.officialUrl,
    catalogUrl: inputs.catalog.event.catalogUrl, keywords: [], catalogFormat: "automation-v1",
  });
  const guides = JSON.parse(file(bundle, "guides.json").content);
  assert.deepEqual(guides.audiences, [
    { id: "startup", label: "Startups" },
    { id: "digital-native", label: "Digital-native companies" },
  ]);
  for (const [index, path] of guides.paths.entries()) {
    const guide = inputs.proposal.guides[index];
    assert.deepEqual(path, {
      id: guide.id, audience: guide.segment, name: guide.name,
      label: guide.name, headline: guide.name, description: guide.outcome,
      fit: guide.fit, outcome: guide.outcome,
      steps: guide.steps.map(({ sessionId, ...step }) => ({ code: "DEV101", ...step })),
    });
  }
  for (const key of Object.keys(bundle.bindings)) assert.equal(bundle.bindings[key], inputs.approval[key]);
  const publicText = bundle.files.map((entry) => entry.content).join("");
  for (const forbidden of ["approvedBy", "approvedAt", "taskHash", "evaluationHash", "modelConfigHash",
    inputs.approval.approvedBy, inputs.proposal.model.id, "readyForHumanReview", "segments"]) {
    assert.ok(!publicText.includes(forbidden), `Public output must not leak ${forbidden}`);
  }
  assert.match(bundle.limitations, /local human-review attestation/);
  assert.match(bundle.limitations, /not proof.*GitHub review/);
  assert.match(bundle.limitations, /permission to publish/);
  bundle.bindings.taskHash = "mutated";
  assert.deepEqual(inputs, before);
});

test("PUB-001: registration URL is included only when known; unscheduled unknown facts remain unknown", () => {
  const inputs = publicationFixture(({ catalog }) => {
    catalog.event.registrationUrl = "https://example.microsoft.com/builders/register";
    Object.assign(catalog.instances[0], { start: null, end: null, status: "unscheduled", duration: 0 });
  });
  const bundle = prepareEventBundle(inputs);
  assert.equal(JSON.parse(file(bundle, "index.md").content).params.registrationUrl, inputs.catalog.event.registrationUrl);
  assert.deepEqual(JSON.parse(file(bundle, "catalog.json").content), inputs.catalog);
});

test("PUB-001: strict local approval schema rejects missing, extra, malformed and unapproved values", () => {
  const valid = publicationFixture().approval;
  validateContract("approval", valid);
  for (const key of Object.keys(valid)) {
    const approval = clone(valid);
    delete approval[key];
    assert.throws(() => validateContract("approval", approval), /approval contract/);
  }
  for (const update of [
    { decision: "pending" }, { schemaVersion: 2 }, { approvedBy: "" }, { approvedBy: "   " },
    { approvedBy: "x".repeat(201) }, { approvedBy: "reviewer\ninjected" },
    { approvedAt: "2026-12-04" }, { approvedAt: "2026-02-30T12:00:00Z" },
    { approvedAt: "yesterday" }, { approvedAt: "2026-12-04T19:00:00" },
    { catalogHash: "A".repeat(64) }, { taskHash: "not-a-hash" },
    { permissionToPublish: true },
  ]) assert.throws(() => validateContract("approval", { ...valid, ...update }), /approval contract/);
});

test("PUB-001: every approval binding is checked against current actual artifacts", () => {
  for (const key of ["eventId", "catalogHash", "evidenceHash", "proposalHash", "evaluationHash", "taskHash"]) {
    const inputs = publicationFixture();
    inputs.approval[key] = key === "eventId" ? "another-edition" : "f".repeat(64);
    assert.throws(() => prepareEventBundle(inputs), new RegExp(`Approval ${key} binding mismatch`));
  }
});

test("GUIDE-005/PUB-001: declared scores below 2 and unresolved findings block preparation", () => {
  for (const change of [
    ({ evaluation }) => { evaluation.segments[0].scores.grounding.score = 1; },
    ({ evaluation }) => { evaluation.segments[1].findings.push({ criterion: "coverage", detail: "Gap", resolution: null }); },
  ]) {
    const inputs = publicationFixture(change);
    assert.throws(() => prepareEventBundle(inputs), /requires revision/);
  }
});

test("GUIDE-003/007: retained trusted authorization cannot be omitted, edited, or replaced by model config", () => {
  for (const authorizedTask of [undefined, null, [], {}, "task"]) {
    const inputs = publicationFixture();
    inputs.authorizedTask = authorizedTask;
    assert.throws(() => prepareEventBundle(inputs), /authorizedTask|authorized taskHash/);
  }
  const edited = publicationFixture();
  edited.authorizedTask.instructions.review = "Replaced instructions";
  assert.throws(() => prepareEventBundle(edited), /authorized taskHash/);
  const swapped = publicationFixture();
  const trusted = clone(swapped.authorizedTask);
  swapped.evaluation.config.modelId = "self-consistent-unauthorized-model";
  swapped.evaluation.config.modelConfigHash = "c".repeat(64);
  rebindPublicationFixture(swapped);
  swapped.authorizedTask = trusted;
  assert.throws(() => prepareEventBundle(swapped), /authorized taskHash/);
});

test("GUIDE-007: full task revalidation catches retrieval/evidence timestamps and raw provenance excluded from semantic hashes", () => {
  for (const change of [
    ({ catalog }) => { catalog.provenance.retrievedAt = "2026-12-05T18:00:00Z"; },
    ({ catalog }) => { catalog.provenance.rawHash = "d".repeat(64); },
    ({ catalog }) => { catalog.provenance.sourceUpdatedAt = "2026-12-04T17:00:00Z"; },
    ({ catalog }) => { catalog.instances[0].attendance.onsite.evidence.observedAt = "2026-12-03T17:00:00Z"; },
  ]) {
    const inputs = publicationFixture(({ catalog }) => {
      catalog.instances[0].attendance.onsite = {
        value: true,
        evidence: { url: catalog.event.officialUrl, observedAt: "2026-12-04T17:00:00Z", excerpt: "Synthetic onsite evidence." },
      };
    });
    const approval = clone(inputs.approval);
    const trusted = clone(inputs.authorizedTask);
    change(inputs);
    rebindPublicationFixture(inputs);
    assert.equal(inputs.approval.catalogHash, approval.catalogHash);
    assert.equal(inputs.approval.evidenceHash, approval.evidenceHash);
    inputs.authorizedTask = trusted;
    inputs.approval = approval;
    assert.throws(() => prepareEventBundle(inputs), /authorized taskHash/);
  }
});

test("GUIDE-007: no time/room carry-forward or stale guide/evaluation/config shortcuts", () => {
  for (const change of [
    ({ catalog }) => { catalog.instances[0].location = "Changed room"; },
    ({ catalog }) => { catalog.instances[0].start = "2027-03-14T01:40:00-08:00"; catalog.instances[0].end = "2027-03-14T03:40:00-07:00"; },
    ({ catalog }) => { catalog.instances[0].description += " New evidence."; },
    ({ proposal }) => { proposal.guides[0].name += " revised"; },
    ({ proposal }) => { proposal.guides[0].steps[0].why = "Changed recommendation."; },
    ({ evaluation }) => { evaluation.segments[0].critique += " Changed critique."; },
    ({ evaluation }) => { evaluation.config.promptVersion = "1.1.0"; },
    ({ evaluation }) => { evaluation.config.maxRevisions = 2; },
  ]) {
    const inputs = publicationFixture();
    change(inputs);
    assert.throws(() => prepareEventBundle(inputs));
    const staleApproval = clone(inputs.approval);
    rebindPublicationFixture(inputs);
    inputs.approval = staleApproval;
    assert.throws(() => prepareEventBundle(inputs), /Approval .*binding mismatch/);
  }
});

test("GUIDE-003/004: canceled-only choices and case-sensitive missing session references fail", () => {
  assert.throws(() => prepareEventBundle(publicationFixture(({ catalog }) => {
    catalog.instances[0].status = "canceled";
  })), /only canceled/);
  assert.throws(() => prepareEventBundle(publicationFixture(({ proposal }) => {
    proposal.guides[0].steps[0].sessionId = "SESSION-1";
  })), /missing session/);
  const inputs = publicationFixture(({ catalog }) => {
    catalog.instances[0].code = "dEv101";
  });
  assert.equal(JSON.parse(file(prepareEventBundle(inputs), "guides.json").content).paths[0].steps[0].code, "dEv101");
});

test("PUB-001: P1-valid fields incompatible with any browser session or event are rejected, never truncated", () => {
  for (const [field, value] of [
    ["id", "../unsafe"], ["id", "x".repeat(201)], ["sessionId", "session/unsafe"],
    ["code", "C".repeat(101)], ["title", "t".repeat(501)], ["description", "d".repeat(8001)],
    ["topics", Array.from({ length: 51 }, (_, index) => `topic-${index}`)],
    ["delivery", Array.from({ length: 51 }, (_, index) => `delivery-${index}`)],
    ["audiences", Array.from({ length: 51 }, (_, index) => `audience-${index}`)],
    ["viewing", Array.from({ length: 51 }, (_, index) => `viewing-${index}`)],
  ]) {
    const inputs = publicationFixture(({ catalog, evaluation, proposal }) => {
      evaluation.config.maxCharsPerChunk = 50000;
      catalog.instances[0][field] = value;
      if (field === "sessionId") {
        proposal.guides.forEach((guide) => { guide.steps[0].sessionId = value; });
        evaluation.segments.forEach((segment) => { segment.coverage[0].sessionId = value; });
      }
    });
    validateContract("catalog", inputs.catalog);
    const before = clone(inputs);
    assert.throws(() => prepareEventBundle(inputs), /Session .*|session identifier/);
    assert.deepEqual(inputs, before);
  }
  for (const field of ["name", "summary"]) {
    const inputs = publicationFixture(({ catalog }) => { catalog.event[field] = "x".repeat(1001); });
    validateContract("catalog", inputs.catalog);
    assert.throws(() => prepareEventBundle(inputs), new RegExp(`Event ${field}`));
  }
});

test("PUB-001: every occurrence is checked, including nonselected session rows", () => {
  const inputs = publicationFixture(({ catalog, evaluation }) => {
    catalog.instances.push({
      ...clone(catalog.instances[0]), id: "unselected-row", sessionId: "session-2", code: "OTHER",
      title: "x".repeat(501),
    });
    evaluation.segments.forEach((segment) => segment.coverage.push({
      sessionId: "session-2", decision: "not-selected", reason: "Synthetic alternative not selected.",
      supportingUrls: [catalog.provenance.sourceUrl],
    }));
  });
  assert.throws(() => prepareEventBundle(inputs), /Session title/);
});

test("PUB-001: curated guides must fit browser editing limits without truncation", () => {
  for (const change of [
    ({ proposal }) => { proposal.guides[0].name = "x".repeat(101); },
    ({ proposal }) => { proposal.guides[0].outcome = "x".repeat(601); },
    ({ proposal }) => { proposal.guides[0].steps[0].why = "x".repeat(601); },
  ]) assert.throws(() => prepareEventBundle(publicationFixture(change)), /Guide title|Guide summary|Session note/);
});

test("PUB-001: preparation CLI prints one JSON bundle or exits nonzero without success output", async () => {
  const directory = new URL(`./fixtures/automation/publication/.cli-${process.pid}/`, import.meta.url);
  await mkdir(directory);
  const inputs = publicationFixture();
  const keys = ["catalog", "proposal", "evaluation", "approval", "authorizedTask"];
  const paths = keys.map((key) => fileURLToPath(new URL(`${key}.json`, directory)));
  const cli = fileURLToPath(new URL("../scripts/automation/prepare.mjs", import.meta.url));
  const run = (args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
  try {
    await Promise.all(paths.map((path, index) => writeFile(path, JSON.stringify(inputs[keys[index]]))));
    const success = run(paths);
    assert.equal(success.status, 0, success.stderr);
    assert.equal(success.stderr, "");
    assert.deepEqual(JSON.parse(success.stdout), prepareEventBundle(inputs));
    const badCount = run(paths.slice(0, 4));
    assert.equal(badCount.status, 1);
    assert.equal(badCount.stdout, "");
    assert.match(badCount.stderr, /Usage/);
    await writeFile(paths[3], "{");
    const badJson = run(paths);
    assert.equal(badJson.status, 1);
    assert.equal(badJson.stdout, "");
    assert.match(badJson.stderr, /not valid JSON/);
    inputs.approval.proposalHash = "f".repeat(64);
    await writeFile(paths[3], JSON.stringify(inputs.approval));
    const stale = run(paths);
    assert.equal(stale.status, 1);
    assert.equal(stale.stdout, "");
    assert.match(stale.stderr, /Approval proposalHash binding mismatch/);
    const missing = run([...paths.slice(0, 4), `${paths[4]}.missing`]);
    assert.equal(missing.status, 1);
    assert.equal(missing.stdout, "");
    assert.match(missing.stderr, /Event preparation failed/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
