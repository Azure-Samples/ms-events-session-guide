import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdir, writeFile, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import {
  validateCanonicalCatalog, validateAudiences, canonicalContentHash, canonicalEvidenceHash,
  toPublicCatalog, migrateCatalogV1, mapSourceCatalog,
} from "../scripts/automation/canonical.mjs";

const original = JSON.parse(await readFile(new URL("./fixtures/automation/catalog.v1.json", import.meta.url), "utf8"));
const sourceFixture = JSON.parse(await readFile(new URL("./fixtures/automation/v2/raw-session-feed.json", import.meta.url), "utf8"));
const copy = () => migrateCatalogV1(structuredClone(original));
const unknownAttendance = () => Object.fromEntries(["onsite", "liveOnline", "recording"]
  .map((key) => [key, { value: null, evidence: null }]));
const minimal = () => ({
  schemaVersion: 2, event: structuredClone(original.event), provenance: structuredClone(original.provenance),
  sessions: [{ id: "session-1", title: "Build useful products" }],
  occurrences: [{ id: "occurrence-1", sessionId: "session-1", start: null, end: null,
    status: "unscheduled", attendance: unknownAttendance() }],
});
const rawFeed = () => structuredClone(sourceFixture);
const map = (raw = rawFeed(), previous = null) => mapSourceCatalog(raw, {
  event: original.event, provenance: original.provenance, previous,
});
const audience = (id = "startup", slug = "startups") => ({
  id, slug, label: "Useful builders", version: "1.0.0", rubric: "Evidence of a useful product outcome.",
});

test("A1: minimal canonical input preserves required-nullable facts and defaults only in public projection", () => {
  const catalog = minimal();
  const before = structuredClone(catalog);
  assert.equal(validateCanonicalCatalog(catalog), catalog);
  assert.deepEqual(catalog, before);
  const projection = toPublicCatalog(catalog);
  assert.equal(projection.schemaVersion, 1);
  assert.deepEqual(Object.keys(projection).sort(), ["event", "instances", "provenance", "schemaVersion"]);
  const row = projection.instances[0];
  assert.equal(row.code, "session-1");
  for (const field of ["description", "speakers", "type", "level", "location"]) assert.equal(row[field], "");
  for (const field of ["topics", "delivery", "audiences", "viewing"]) assert.deepEqual(row[field], []);
  assert.equal(row.duration, 0);
  assert.equal(row.officialUrl, null);
  assert.deepEqual(row.attendance, unknownAttendance());
  for (const field of ["event", "provenance", "sessions", "occurrences"]) {
    const invalid = minimal(); delete invalid[field];
    assert.throws(() => validateCanonicalCatalog(invalid), undefined, field);
  }
  for (const field of ["start", "end", "attendance", "status", "id", "sessionId"]) {
    const invalid = minimal(); delete invalid.occurrences[0][field];
    assert.throws(() => validateCanonicalCatalog(invalid), undefined, field);
  }
});

test("A1: geography and language are optional enrichment, never eligibility gates", () => {
  const catalog = minimal();
  Object.assign(catalog.event, { countryCode: "SG", city: "Singapore", venue: null, languages: ["zh-Hans-SG", "ms"] });
  catalog.sessions[0].language = "zh-Hans-SG";
  validateCanonicalCatalog(catalog);
  const projected = toPublicCatalog(catalog);
  assert.deepEqual(projected.event, original.event);
  assert.equal(Object.hasOwn(projected.instances[0], "language"), false);
  Object.assign(catalog.event, { countryCode: null, city: null, languages: null });
  catalog.sessions[0].language = null;
  validateCanonicalCatalog(catalog);
  for (const language of ["x-source-tag", "i-klingon", "en-GB-oed"]) {
    catalog.sessions[0].language = language;
    validateCanonicalCatalog(catalog);
  }
  for (const countryCode of ["sg", "SGP", 65]) {
    assert.throws(() => validateCanonicalCatalog({ ...catalog, event: { ...catalog.event, countryCode } }));
  }
  catalog.sessions[0].language = "not_a_language";
  assert.throws(() => validateCanonicalCatalog(catalog), /language/);
});

test("A1: strict optional types, unknown fields and browser bounds reject instead of truncating", () => {
  for (const change of [
    (c) => { c.extra = true; }, (c) => { c.event.summary = null; },
    (c) => { c.event.name = "x".repeat(1001); }, (c) => { c.event.registrationUrl = undefined; },
    (c) => { c.sessions[0].description = null; }, (c) => { c.sessions[0].speakers = []; },
    (c) => { c.sessions[0].title = "x".repeat(501); },
    (c) => { c.sessions[0].description = "x".repeat(8001); },
    (c) => { c.sessions[0].id = "bad/id"; }, (c) => { c.sessions[0].extra = "hidden"; },
    (c) => { c.sessions[0].topics = Array.from({ length: 51 }, (_, n) => `${n}`); },
    (c) => { c.occurrences[0].location = null; }, (c) => { c.occurrences[0].duration = 0; },
  ]) {
    const catalog = minimal(); change(catalog);
    assert.throws(() => validateCanonicalCatalog(catalog));
  }
});

test("A1: shared URL validation prevents browser/ICS and source URL mismatches", () => {
  for (const url of ["https://example.com/a%0Aevil", "https://example.com/<bad>", "https://user@example.com", "http://example.com"]) {
    for (const change of [
      (c) => { c.provenance.sourceUrl = url; }, (c) => { c.event.officialUrl = url; },
      (c) => { c.sessions[0].officialUrl = url; },
      (c) => { c.occurrences[0].attendance.onsite = { value: false,
        evidence: { url, observedAt: original.provenance.retrievedAt, excerpt: "No onsite attendance." } }; },
    ]) {
      const catalog = minimal(); change(catalog);
      assert.throws(() => validateCanonicalCatalog(catalog), undefined, url);
    }
  }
});

test("A1: group references are bounded and exact in both directions", () => {
  const catalog = minimal();
  catalog.event.eventGroupId = "tour-2027";
  assert.throws(() => validateCanonicalCatalog(catalog), /group/i);
  catalog.eventGroup = { id: "tour-2027", name: "Official tour", edition: "2027",
    officialUrl: "https://example.microsoft.com/tour", type: "tour" };
  validateCanonicalCatalog(catalog);
  delete catalog.event.eventGroupId;
  assert.throws(() => validateCanonicalCatalog(catalog), /group/i);
  catalog.event.eventGroupId = "other";
  assert.throws(() => validateCanonicalCatalog(catalog), /group/i);
});

test("A2: raw mapping preserves optional event-group relationships instead of rejecting tour stops", () => {
  const eventGroup = { id: "tour-2027", name: "Synthetic tour", edition: "2027",
    officialUrl: "https://example.microsoft.com/tour", type: "tour" };
  const result = mapSourceCatalog(rawFeed(), {
    event: { ...original.event, eventGroupId: eventGroup.id },
    eventGroup, provenance: original.provenance,
  });
  assert.deepEqual(result.catalog.eventGroup, eventGroup);
  assert.equal(result.catalog.event.eventGroupId, eventGroup.id);
  assert.throws(() => mapSourceCatalog(rawFeed(), {
    event: { ...original.event, eventGroupId: "different" },
    eventGroup, provenance: original.provenance,
  }), /group/i);
});

test("A1: occurrences require consistent whole-minute offset-aware schedules", () => {
  const valid = copy();
  assert.equal(toPublicCatalog(valid).instances[0].duration, 60, "DST duration uses instants");
  for (const change of [
    (o) => { o.end = null; }, (o) => { o.start = "2027-03-14T01:30:00"; },
    (o) => { o.start = "2027-02-30T01:30:00Z"; }, (o) => { o.end = o.start; },
    (o) => { o.end = "2027-03-14T10:30:30Z"; }, (o) => { o.end = "2027-03-16T10:30:00Z"; },
    (o) => { o.status = "unscheduled"; },
  ]) {
    const catalog = copy(); change(catalog.occurrences[0]);
    assert.throws(() => validateCanonicalCatalog(catalog));
  }
  valid.occurrences[0].status = "canceled";
  validateCanonicalCatalog(valid);
  valid.occurrences[0].start = null; valid.occurrences[0].end = null;
  validateCanonicalCatalog(valid);
  valid.occurrences[0].status = "scheduled";
  assert.throws(() => validateCanonicalCatalog(valid), /scheduled/);
});

test("A1: attendance retains explicit false and null without inference", () => {
  const catalog = copy();
  const fact = catalog.occurrences[0].attendance.liveOnline;
  fact.value = false;
  assert.throws(() => validateCanonicalCatalog(catalog), /evidence/);
  fact.evidence = { url: original.event.catalogUrl, observedAt: original.provenance.retrievedAt, excerpt: "No live broadcast." };
  validateCanonicalCatalog(catalog);
  assert.equal(toPublicCatalog(catalog).instances[0].attendance.liveOnline.value, false);
  fact.value = null;
  assert.throws(() => validateCanonicalCatalog(catalog), /evidence/);
});

test("A1: duplicate, orphan, missing and fallback-code collisions fail", () => {
  for (const change of [
    (c) => { c.sessions.push(structuredClone(c.sessions[0])); },
    (c) => { c.occurrences.push(structuredClone(c.occurrences[0])); },
    (c) => { c.occurrences[0].sessionId = "missing"; },
    (c) => { c.sessions.push({ id: "missing-occurrence", title: "Other" }); },
    (c) => {
      c.sessions.push({ id: "other", code: c.sessions[0].id, title: "Other" });
      c.occurrences.push({ ...structuredClone(c.occurrences[0]), id: "other-occurrence", sessionId: "other" });
    },
  ]) {
    const catalog = minimal(); change(catalog);
    assert.throws(() => validateCanonicalCatalog(catalog));
  }
});

test("A1: configurable audience registry accepts third audiences and blocks collisions", () => {
  const registry = { schemaVersion: 2, audiences: [audience(), audience("digital-native", "digital-natives"), audience("enterprise", "enterprises")] };
  assert.equal(validateAudiences(registry), registry);
  for (const change of [
    (r) => { r.audiences[2].id = "startup"; }, (r) => { r.audiences[2].slug = "startups"; },
    (r) => { r.audiences[0].slug = "api"; }, (r) => { r.audiences[0].slug = "events"; },
    (r) => { r.audiences[0].id = "Upper"; }, (r) => { r.audiences[0].rubric = ""; },
    (r) => { r.audiences[0].version = "next"; }, (r) => { r.audiences[0].extra = true; },
    (r) => { r.audiences = []; }, (r) => { r.audiences = Array(21).fill(audience()); },
  ]) {
    const invalid = structuredClone(registry); change(invalid);
    assert.throws(() => validateAudiences(invalid));
  }
});

test("A1: semantic hashes ignore retrieval/evidence churn, set ordering and UTC-equivalent offsets", () => {
  const catalog = map().catalog;
  catalog.event.languages = ["en", "zh-Hans"];
  catalog.occurrences[0].attendance.recording = { value: true, evidence: {
    url: original.event.catalogUrl, observedAt: original.provenance.retrievedAt, excerpt: "Recording available.",
  } };
  const contentHash = canonicalContentHash(catalog), evidenceHash = canonicalEvidenceHash(catalog);
  const changed = structuredClone(catalog);
  changed.provenance.retrievedAt = "2026-12-05T00:00:00Z";
  changed.provenance.sourceUpdatedAt = changed.provenance.retrievedAt;
  changed.provenance.rawHash = "b".repeat(64);
  changed.occurrences[0].attendance.recording.evidence.observedAt = changed.provenance.retrievedAt;
  changed.occurrences[0].start = "2027-03-14T17:00:00+08:00";
  changed.occurrences[0].end = "2027-03-14T18:00:00+08:00";
  changed.occurrences.reverse(); changed.sessions.reverse(); changed.sessions[0].topics.reverse();
  changed.event.languages.reverse();
  assert.equal(canonicalContentHash(changed), contentHash);
  assert.equal(canonicalEvidenceHash(changed), evidenceHash);
  assert.deepEqual(catalog.sessions[0].topics, ["AI", "Architecture"], "hashing is nonmutating");
});

test("A1: hashes bind new metadata and evidence excludes only occurrence time and room", () => {
  const catalog = copy();
  const contentHash = canonicalContentHash(catalog), evidenceHash = canonicalEvidenceHash(catalog);
  const timed = structuredClone(catalog);
  timed.occurrences[0].start = "2027-03-14T10:00:00Z";
  timed.occurrences[0].end = "2027-03-14T11:00:00Z";
  timed.occurrences[0].location = "Hall B";
  assert.notEqual(canonicalContentHash(timed), contentHash);
  assert.equal(canonicalEvidenceHash(timed), evidenceHash);
  for (const change of [
    (c) => { c.event.countryCode = "SG"; }, (c) => { c.sessions[0].language = "ms"; },
    (c) => { c.sessions[0].description += " New detail"; }, (c) => { c.occurrences[0].status = "canceled"; },
    (c) => { c.provenance.adapter.version = "2.0.0"; }, (c) => { c.provenance.sourceUrl += "/new"; },
    (c) => { c.occurrences.push({ ...structuredClone(c.occurrences[0]), id: "repeat" }); },
    (c) => { c.event.eventGroupId = "campaign"; c.eventGroup = {
      id: "campaign", name: "Official campaign", edition: "2027", officialUrl: original.event.officialUrl,
    }; },
  ]) {
    const changed = copy(); change(changed);
    assert.notEqual(canonicalContentHash(changed), contentHash);
    assert.notEqual(canonicalEvidenceHash(changed), evidenceHash);
  }
});

test("A1: explicit v1 migration roundtrips and rejects divergent repeat metadata", () => {
  const legacy = structuredClone(original);
  legacy.instances.push({ ...structuredClone(legacy.instances[0]), id: "repeat", start: null, end: null,
    duration: 0, status: "unscheduled", location: "Different room" });
  assert.deepEqual(toPublicCatalog(migrateCatalogV1(legacy)), legacy);
  legacy.instances[1].description += " Different abstract";
  assert.throws(() => migrateCatalogV1(legacy), /Inconsistent shared session metadata/);
  assert.throws(() => migrateCatalogV1({ ...original, schemaVersion: 2 }), /schemaVersion/);
  const unknownDuration = structuredClone(original);
  Object.assign(unknownDuration.instances[0], { start: null, end: null, status: "unscheduled", duration: 30 });
  assert.throws(() => migrateCatalogV1(unknownDuration), /cannot discard inconsistent duration/);
});

test("A2: distinct raw source names map to independently specified canonical records", () => {
  const raw = rawFeed(), before = structuredClone(raw);
  const mapped = map(raw);
  assert.deepEqual(mapped.catalog.sessions, [{
    id: "source-42", title: "Source title", code: "SRC42", description: "Source abstract",
    speakers: "Ada Example", topics: ["AI", "Architecture"], sourceAudiences: ["Founders"], language: "zh-Hans-SG",
  }]);
  assert.deepEqual(mapped.catalog.occurrences[0], {
    id: "showing-11", sessionId: "source-42", start: "2027-03-14T09:00:00Z",
    end: "2027-03-14T10:00:00Z", status: "scheduled", location: "Hall A", attendance: unknownAttendance(),
  });
  assert.deepEqual(mapped.reconciliation, { added: ["showing-11", "showing-12"], changed: [], missing: [], canceled: [] });
  assert.equal(mapped.catalogHash, canonicalContentHash(mapped.catalog));
  assert.equal(mapped.evidenceHash, canonicalEvidenceHash(mapped.catalog));
  assert.deepEqual(raw, before);
  assert.deepEqual(map(raw), mapped, "mapping deterministic");
});

test("A2: incomplete, unknown, duplicate, inconsistent and reassigned raw rows fail closed", () => {
  for (const change of [
    (r) => { r.total = 3; }, (r) => { r.total = 0; }, (r) => { r.total = "2"; },
    (r) => { r.format = "normalized-v2"; }, (r) => { r.nextPage = "/more"; },
    (r) => { r.items[0].unknown = true; }, (r) => { delete r.items[0].occurrenceKey; },
    (r) => { r.items[1].occurrenceKey = r.items[0].occurrenceKey; },
    (r) => { r.items[1].abstract = "Conflicting metadata"; },
  ]) {
    const raw = rawFeed(); change(raw);
    assert.throws(() => map(raw));
  }
  const previous = map().catalog;
  const missing = rawFeed(); missing.items.pop(); missing.total = 1;
  assert.throws(() => map(missing, previous), /missing published occurrence/);
  const reassigned = rawFeed(); reassigned.items[0].sessionKey = "reassigned";
  reassigned.items[0].sessionCode = "NEW";
  assert.throws(() => map(reassigned, previous), /reassign/);
  const canceled = rawFeed(); canceled.items[0].status = "canceled";
  assert.deepEqual(map(canceled, previous).reconciliation.canceled, ["showing-11"]);
});

test("A2: offline mapping CLI is read-only and reports errors without success output", async () => {
  const dir = new URL(`../test-results/canonical-cli-${process.pid}/`, import.meta.url);
  await mkdir(dir, { recursive: true });
  try {
    const values = [rawFeed(), original.event, original.provenance];
    const paths = ["raw.json", "event.json", "provenance.json"].map((name) => new URL(name, dir));
    await Promise.all(paths.map((path, i) => writeFile(path, JSON.stringify(values[i]))));
    const args = paths.map((path) => path.pathname);
    const run = (...paths) => spawnSync(process.execPath, ["scripts/automation/map-catalog.mjs", ...paths], { encoding: "utf8" });
    const success = run(...args);
    assert.equal(success.status, 0, success.stderr);
    assert.deepEqual(JSON.parse(success.stdout), map());
    const usage = run();
    assert.notEqual(usage.status, 0); assert.match(usage.stderr, /Usage:/); assert.equal(usage.stdout, "");
    values[0].items[0].unexpected = true;
    await writeFile(paths[0], JSON.stringify(values[0]));
    const failure = run(...args);
    assert.notEqual(failure.status, 0); assert.match(failure.stderr, /unknown field/); assert.equal(failure.stdout, "");
    assert.deepEqual(await Promise.all(paths.map(async (path) => JSON.parse(await readFile(path, "utf8")))), values);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
