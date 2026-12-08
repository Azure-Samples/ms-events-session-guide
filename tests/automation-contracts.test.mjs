import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import {
  validateContract, catalogContentHash, catalogEvidenceHash,
  compareCatalogs, migrateLegacyCatalog, eventScopedKey,
} from "../scripts/automation/contracts.mjs";

const fixtureUrl = new URL("./fixtures/automation/catalog.v1.json", import.meta.url);
const fixture = JSON.parse(await readFile(fixtureUrl, "utf8"));
const copy = () => structuredClone(fixture);
const unknown = () => ({ value: null, evidence: null });
const evidence = () => ({
  url: fixture.instances[0].officialUrl,
  observedAt: fixture.provenance.retrievedAt,
  excerpt: "This occurrence will be livestreamed.",
});

test("ING-002: validates the versioned snapshot without mutating its input", () => {
  const input = copy();
  assert.equal(validateContract("catalog", input), input);
  assert.deepEqual(input, fixture);
  assert.equal(input.instances[0].duration, 60, "DST elapsed time is one hour");
  assert.throws(() => validateContract("catalog", { ...input, schemaVersion: 2 }), /schemaVersion/);
  assert.throws(() => validateContract("missing", input), /Unknown contract/);
});

test("ING-002: rejects malformed dates, time zones, links, extensions and duration", () => {
  for (const [label, change] of [
    ["date", (s) => { s.event.startDate = "2027-02-30"; }],
    ["order", (s) => { s.event.endDate = "2027-01-01"; }],
    ["zone", (s) => { s.event.timeZone = "Mars/Olympus"; }],
    ["url", (s) => { s.event.officialUrl = "https://user:secret@example.com/"; }],
    ["url whitespace", (s) => { s.event.officialUrl = "https://example.com/a b"; }],
    ["private extension", (s) => { s.executable = "untrusted"; }],
    ["empty title", (s) => { s.instances[0].title = "  "; }],
    ["timestamp", (s) => { s.instances[0].start = "2027-03-14T01:30:00"; }],
    ["invalid calendar date", (s) => { s.instances[0].start = "2027-02-30T01:30:00Z"; }],
    ["end order", (s) => { s.instances[0].end = s.instances[0].start; }],
    ["duration", (s) => { s.instances[0].duration = 45; }],
    ["partial time", (s) => { s.instances[0].end = null; }],
    ["duplicate topic", (s) => { s.instances[0].topics.push("Architecture"); }],
  ]) {
    const input = copy();
    change(input);
    assert.throws(() => validateContract("catalog", input), undefined, label);
  }
});

test("ING-003: online delivery is not evidence of live online availability", () => {
  const input = copy();
  assert.deepEqual(validateContract("catalog", input).instances[0].attendance.liveOnline, unknown());
  input.instances[0].attendance.liveOnline.value = true;
  assert.throws(() => validateContract("catalog", input), /evidence/);
  input.instances[0].attendance.liveOnline.evidence = evidence();
  validateContract("catalog", input);
  input.instances[0].attendance.liveOnline.value = false;
  validateContract("catalog", input);
  input.instances[0].attendance.liveOnline.value = null;
  assert.throws(() => validateContract("catalog", input), /evidence/);
});

test("ING-002/005: occurrences have unique IDs and one-to-one session/code mappings", () => {
  const input = copy();
  input.instances.push(structuredClone(input.instances[0]));
  assert.throws(() => validateContract("catalog", input), /Duplicate occurrence/);
  input.instances[1].id = "occurrence-2";
  validateContract("catalog", input);
  input.instances[1].code = "OTHER";
  assert.throws(() => validateContract("catalog", input), /session.*code/i);
  input.instances[1].code = "DEV101";
  input.instances[1].sessionId = "other-session";
  assert.throws(() => validateContract("catalog", input), /session.*code/i);
});

test("ING-002: unscheduled and canceled facts are explicit", () => {
  const input = copy();
  Object.assign(input.instances[0], { status: "unscheduled", start: null, end: null, duration: 0 });
  validateContract("catalog", input);
  input.instances[0].status = "scheduled";
  assert.throws(() => validateContract("catalog", input), /scheduled/);
  input.instances[0].status = "canceled";
  validateContract("catalog", input);
});

test("ING-006: semantic hashes ignore retrieval churn, field/set order and source-update metadata", () => {
  const input = copy();
  const firstHash = catalogContentHash(input);
  input.provenance.retrievedAt = "2026-12-05T18:00:00Z";
  input.provenance.sourceUpdatedAt = "2026-12-05T17:00:00Z";
  input.provenance.rawHash = "b".repeat(64);
  assert.equal(catalogContentHash(input), firstHash);
  const reversedKeys = Object.fromEntries(Object.entries(input).reverse());
  assert.equal(catalogContentHash(reversedKeys), firstHash);
  input.instances[0].start = "2027-03-14T09:30:00.000Z";
  input.instances[0].end = "2027-03-14T10:30:00Z";
  assert.equal(catalogContentHash(input), firstHash, "Equivalent offset representations are the same instants");
  input.instances[0].attendance.liveOnline = { value: true, evidence: evidence() };
  const verifiedHash = catalogContentHash(input);
  input.instances[0].attendance.liveOnline.evidence.observedAt = "2026-12-05T18:00:00Z";
  assert.equal(catalogContentHash(input), verifiedHash);
  assert.notEqual(verifiedHash, firstHash);
});

test("ING-006: occurrence/set reordering is a semantic no-op; input is not reordered", () => {
  const input = copy();
  input.instances[0].topics = ["Architecture", "Testing"];
  input.instances.push({ ...structuredClone(input.instances[0]), id: "another" });
  const expected = catalogContentHash(input);
  input.instances.reverse();
  input.instances.forEach((s) => s.topics.reverse());
  const original = structuredClone(input);
  assert.equal(catalogContentHash(input), expected);
  assert.deepEqual(input, original);
});

test("GUIDE-003/007 foundation: evidence hash separates schedule changes from recommendation changes", () => {
  const input = copy();
  const content = catalogContentHash(input);
  const grounding = catalogEvidenceHash(input);
  Object.assign(input.instances[0], {
    start: "2027-03-14T18:00:00Z", end: "2027-03-14T19:00:00Z", location: "Room B",
  });
  assert.notEqual(catalogContentHash(input), content);
  assert.equal(catalogEvidenceHash(input), grounding);
  input.instances[0].status = "canceled";
  assert.notEqual(catalogEvidenceHash(input), grounding);
  input.instances[0].status = "scheduled";
  input.instances[0].description += " New subject matter.";
  assert.notEqual(catalogEvidenceHash(input), grounding);
});

test("ING-005: update comparison reports missing separately from canceled; never changes identities", () => {
  const previous = copy();
  previous.instances.push({ ...structuredClone(previous.instances[0]), id: "repeat" });
  const next = copy();
  next.instances[0].title = "An updated title";
  assert.deepEqual(compareCatalogs(previous, next), {
    added: [], changed: ["occurrence-1"], missing: ["repeat"], canceled: [],
  });
  next.instances[0].status = "canceled";
  assert.deepEqual(compareCatalogs(previous, next).canceled, ["occurrence-1"]);
  next.instances[0].sessionId = "replacement";
  assert.throws(() => compareCatalogs(previous, next), /identity/);
  next.instances[0].sessionId = "session-1";
  next.event.id = "another-event";
  assert.throws(() => compareCatalogs(previous, next), /event identity/);
});

test("ING-002/003 compatibility: legacy normalized import preserves IDs and never guesses livestream facts", () => {
  const instance = structuredClone(fixture.instances[0]);
  for (const key of ["attendance", "officialUrl", "status"]) delete instance[key];
  const legacy = { updated: "2026-12-01T10:00:00Z", instances: [instance] };
  const saved = structuredClone(legacy);
  const result = migrateLegacyCatalog(legacy, fixture.event, fixture.provenance);
  assert.equal(result.instances[0].id, "occurrence-1");
  assert.equal(result.instances[0].sessionId, "session-1");
  assert.equal(result.instances[0].officialUrl, null);
  assert.deepEqual(result.instances[0].attendance.liveOnline, unknown());
  assert.equal(result.provenance.sourceUpdatedAt, legacy.updated);
  assert.deepEqual(legacy, saved);
  legacy.instances[0].id = "";
  assert.throws(() => migrateLegacyCatalog(legacy, fixture.event, fixture.provenance));
});

test("ING-005: event-scoped identity keys cannot collide through delimiters", () => {
  assert.notEqual(eventScopedKey("one", "a:b"), eventScopedKey("one-a", "b"));
  assert.notEqual(eventScopedKey("one", "session"), eventScopedKey("two", "session"));
  assert.throws(() => eventScopedKey("../bad", "one"));
  assert.throws(() => eventScopedKey("one", ""));
});

test("DISC-002/004 contract: candidates can await dates/catalog without fabricated metadata", () => {
  const candidate = {
    schemaVersion: 1, id: fixture.event.id, name: fixture.event.name,
    officialUrl: fixture.event.officialUrl, startDate: null, endDate: null, timeZone: null,
    state: "awaiting-catalog", decisionReason: "", provenance: fixture.provenance,
    relevance: { startup: "Product engineering", "digital-native": "Platform architecture" },
  };
  validateContract("candidate", candidate);
  candidate.state = "rejected";
  assert.throws(() => validateContract("candidate", candidate), /decisionReason/);
  candidate.decisionReason = "Outside the audience scope";
  validateContract("candidate", candidate);
});

test("DISC-001/ING-001 contract: source definitions bind capability, host and explicit limits", () => {
  const source = {
    schemaVersion: 1, id: "fixture-directory", version: "1.0.0", capability: "discovery",
    entryUrl: "https://events.microsoft.com/en-us/", allowedHosts: ["events.microsoft.com"],
    limits: { maxRequests: 20, maxPages: 10, maxResponseBytes: 1000000, timeoutMs: 10000 },
    accessReview: { status: "pending", reviewedAt: null },
  };
  validateContract("source", source);
  source.entryUrl = "https://unrelated.example/";
  assert.throws(() => validateContract("source", source), /allowedHosts/);
  source.entryUrl = "https://events.microsoft.com/";
  source.allowedHosts.push("*.microsoft.com");
  assert.throws(() => validateContract("source", source), /allowedHosts/);
});

test("GUIDE-001/003 contract: both segments, full-pool coverage and exact catalog hashes", () => {
  const guide = (segment) => ({
    id: `${segment}-engineering`, segment, name: "Engineering choices", fit: "Product builders",
    outcome: "An implementation plan",
    steps: [{ sessionId: "session-1", stage: "Design", why: "Compare failure scenarios", takeaway: "Review your design" }],
  });
  const proposal = {
    schemaVersion: 1, eventId: fixture.event.id, catalogHash: catalogContentHash(fixture),
    evidenceHash: catalogEvidenceHash(fixture), rubricVersion: "1.0.0", promptVersion: "1.0.0",
    model: { provider: "github-copilot", id: "configured-later", configHash: "c".repeat(64) },
    coveredSessionIds: ["session-1"],
    guides: [guide("startup"), guide("digital-native")],
  };
  validateContract("guides", proposal, { catalog: fixture });
  proposal.coveredSessionIds = [];
  assert.throws(() => validateContract("guides", proposal, { catalog: fixture }), /coverage|coveredSessionIds/);
  proposal.coveredSessionIds = ["session-1"];
  proposal.catalogHash = "d".repeat(64);
  assert.throws(() => validateContract("guides", proposal, { catalog: fixture }), /catalogHash/);
  proposal.catalogHash = catalogContentHash(fixture);
  proposal.guides[1].segment = "startup";
  assert.throws(() => validateContract("guides", proposal, { catalog: fixture }), /segment/);
});

test("P1 CLI validates offline with machine-readable output and nonzero failure exit", () => {
  const run = (...args) => spawnSync(process.execPath, ["scripts/automation/validate.mjs", ...args], { encoding: "utf8" });
  const ok = run("catalog", fixtureUrl.pathname);
  assert.equal(ok.status, 0, ok.stderr);
  const result = JSON.parse(ok.stdout);
  assert.equal(result.valid, true);
  assert.equal(result.catalogHash, catalogContentHash(fixture));
  const invalid = run("candidate", fixtureUrl.pathname);
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, "");
  assert.match(invalid.stderr, /candidate/);
  assert.equal(run().status, 1);
});

test("ING-002 compatibility: migrate the existing normalized fixture without losing IDs", async () => {
  const legacy = JSON.parse(await readFile(new URL("./fixtures/content/events/fabrikam-summit-2027/catalog.json", import.meta.url), "utf8"));
  const result = migrateLegacyCatalog(legacy, fixture.event, fixture.provenance);
  assert.deepEqual(result.instances.map((item) => [item.id, item.sessionId, item.code]),
    legacy.instances.map((item) => [item.id, item.sessionId, item.code]));
  assert.ok(result.instances.every((item) => item.attendance.liveOnline.value === null));
});

test("ING-002 compatibility: migration cannot silently downgrade an already enriched snapshot", () => {
  assert.throws(() => migrateLegacyCatalog(fixture, fixture.event, fixture.provenance), /legacy/i);
  const legacy = { instances: [structuredClone(fixture.instances[0])] };
  assert.throws(() => migrateLegacyCatalog(legacy, fixture.event, fixture.provenance), /enriched/i);
});
