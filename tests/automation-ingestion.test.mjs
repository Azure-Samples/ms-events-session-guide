// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ingestCatalog } from "../scripts/automation/ingestion.mjs";
import {
  validateContract, catalogContentHash, catalogEvidenceHash, compareCatalogs,
} from "../scripts/automation/contracts.mjs";

const fixtures = new URL("./fixtures/automation/ingestion/", import.meta.url);
const [sourceFixture, eventFixture, firstPage, lastPage] = await Promise.all(
  ["source.json", "event.json", "page-1.json", "page-2.json"]
    .map(async (name) => JSON.parse(await readFile(new URL(name, fixtures), "utf8"))),
);
const hash = (value) => createHash("sha256").update(value).digest("hex");
const clone = (value) => structuredClone(value);
const retrievedTimes = ["2026-12-04T18:00:00Z", "2026-12-04T18:01:00Z"];

function setup() {
  const source = clone(sourceFixture);
  const event = clone(eventFixture);
  const pages = [clone(firstPage), clone(lastPage)];
  const calls = [];
  const responses = [];
  const urls = [source.entryUrl, firstPage.next];
  const getPage = async (url) => {
    calls.push(url);
    const index = urls.indexOf(url);
    assert.notEqual(index, -1, "unexpected fixture URL; tests must never use real network");
    const body = JSON.stringify(pages[index]);
    const response = {
      url, body, retrievedAt: retrievedTimes[index], rawHash: hash(body), headers: {},
    };
    responses.push(response);
    return response;
  };
  return { source, event, pages, calls, responses, getPage, mode: "offline" };
}

test("ING-001/004: independently ingests every normalized-v1 page with exact P1 fields", async () => {
  const input = setup();
  const saved = clone({ source: input.source, event: input.event, pages: input.pages });
  const result = await ingestCatalog(input);
  assert.deepEqual(Object.keys(result).sort(), [
    "catalog", "diff", "evidenceHash", "mode", "reconciliation", "schemaVersion", "snapshotHash",
  ]);
  assert.deepEqual(result.reconciliation, {
    pages: 2, fetched: 2, accepted: 2, rejected: 0, duplicates: 0, expectedTotal: 2,
  });
  assert.equal(result.schemaVersion, 1);
  assert.equal(result.diff, null);
  assert.equal(result.mode, "offline");
  assert.deepEqual(input.calls, [input.source.entryUrl, firstPage.next]);
  assert.deepEqual(result.catalog, {
    schemaVersion: 1, event: input.event,
    provenance: {
      sourceUrl: input.source.entryUrl,
      retrievedAt: retrievedTimes[1], sourceUpdatedAt: firstPage.sourceUpdatedAt,
      adapter: { id: input.source.id, version: input.source.version },
      rawHash: hash(JSON.stringify(input.responses.map((response) => response.rawHash))),
    },
    instances: [firstPage.instances[0], lastPage.instances[0]],
  });
  assert.equal(validateContract("catalog", result.catalog), result.catalog);
  assert.equal(result.snapshotHash, catalogContentHash(result.catalog));
  assert.equal(result.evidenceHash, catalogEvidenceHash(result.catalog));
  assert.deepEqual({ source: input.source, event: input.event, pages: input.pages }, saved);
  result.catalog.event.name = "Caller-owned result";
  assert.deepEqual(input.event, saved.event, "result must not alias event input");
});

test("ING-003: preserve explicit enriched facts and leave an online-only label unknown", async () => {
  const result = await ingestCatalog(setup());
  const [unverified, verified] = result.catalog.instances;
  assert.deepEqual(unverified.delivery, ["Online"]);
  assert.deepEqual(unverified.attendance.liveOnline, { value: null, evidence: null });
  assert.deepEqual(verified.attendance, lastPage.instances[0].attendance);
  assert.equal(verified.attendance.recording.value, false);
  assert.equal(verified.officialUrl, lastPage.instances[0].officialUrl);
});

test("ING-001: arbitrary source IDs, explicit offline mode and validated source capability", async () => {
  const input = setup();
  input.source.id = "any-reviewed-id";
  assert.equal((await ingestCatalog(input)).catalog.provenance.adapter.id, "any-reviewed-id");
  await assert.rejects(ingestCatalog({ ...input, getPage: undefined }), /Offline.*injected/);
  await assert.rejects(ingestCatalog({ ...input, mode: "partial" }), /mode/);
  await assert.rejects(ingestCatalog({ ...input, getPage: null }), /getPage/);
  input.source.capability = "discovery";
  await assert.rejects(ingestCatalog(input), /catalog source capability/);
  input.source.capability = "catalog";
  input.source.limits.maxPages = 0;
  await assert.rejects(ingestCatalog(input), /source contract/);
  assert.equal(input.calls.length, 2, "invalid configurations never call the getter");
});

test("ING-001: default live mode requires approved access even with an injected getter", async () => {
  const input = setup();
  delete input.mode;
  for (const status of ["pending", "blocked"]) {
    input.source.accessReview.status = status;
    await assert.rejects(ingestCatalog(input), /approved.*accessReview/);
  }
  assert.equal(input.calls.length, 0, "unapproved live mode must fail before invoking the getter");
  input.source.accessReview = { status: "approved", reviewedAt: "2026-12-04T17:00:00Z" };
  assert.equal((await ingestCatalog(input)).mode, "live");
  input.source.accessReview = { status: "pending", reviewedAt: null };
  await assert.rejects(ingestCatalog({ ...input, getPage: undefined }), /approved.*accessReview/);
});

test("ING-002/004: strict page envelope, explicit totals and explicit termination", async (t) => {
  for (const [label, change, error] of [
    ["extra field", (p) => { p.unrecognized = true; }, /exactly/],
    ["missing total", (p) => { delete p.total; }, /explicit total.*cannot be inferred/],
    ["missing next", (p) => { delete p.next; }, /exactly/],
    ["missing source time", (p) => { delete p.sourceUpdatedAt; }, /exactly/],
    ["wrong version", (p) => { p.schemaVersion = 2; }, /schemaVersion/],
    ["wrong edition", (p) => { p.eventId = "builders-2028"; }, /eventId/],
    ["null total", (p) => { p.total = null; }, /nonnegative integer/],
    ["negative total", (p) => { p.total = -1; }, /nonnegative integer/],
    ["fractional total", (p) => { p.total = 2.5; }, /nonnegative integer/],
    ["unbounded total", (p) => { p.total = 20001; }, /20000/],
    ["non-array rows", (p) => { p.instances = {}; }, /instances.*array/],
    ["non-HTTPS next", (p) => { p.next = "http://example.microsoft.com/page"; }, /HTTPS/],
    ["relative next", (p) => { p.next = "?page=2"; }, /absolute HTTPS/],
    ["undefined termination", (p) => { p.next = false; }, /absolute HTTPS/],
    ["foreign next host", (p) => { p.next = "https://unapproved.example.com/page"; }, /allowlist/],
    ["credentials", (p) => { p.next = "https://name:password@example.microsoft.com/page"; }, /allowlist/],
    ["unreviewed port", (p) => { p.next = "https://example.microsoft.com:8443/page"; }, /host\/port allowlist/],
    ["URL whitespace", (p) => { p.next = "https://example.microsoft.com/a b"; }, /HTTPS/],
  ]) {
    await t.test(label, async () => {
      const input = setup();
      change(input.pages[0]);
      await assert.rejects(ingestCatalog(input), error);
      assert.equal(input.calls.length, 1);
    });
  }
});

test("ING-004: page consistency and completeness failures never produce a partial snapshot", async (t) => {
  for (const [label, change, error] of [
    ["inconsistent total", (p) => { p[1].total = 3; }, /inconsistent total/],
    ["inconsistent update", (p) => { p[1].sourceUpdatedAt = null; }, /inconsistent sourceUpdatedAt/],
    ["truncated terminal", (p) => { p[0].next = null; }, /expected total 2, fetched 1.*truncated/],
    ["excess rows", (p) => { p.forEach((v) => { v.total = 1; }); }, /exceed.*total/],
    ["empty initial", (p) => { p[0].instances = []; }, /empty initial/],
    ["empty catalog", (p) => { Object.assign(p[0], { instances: [], total: 0, next: null }); }, /empty initial/],
    ["empty truncated last page", (p) => { p[1].instances = []; }, /truncated/],
    ["duplicate occurrence", (p) => { p[1].instances = clone(p[0].instances); }, /duplicate occurrence/i],
    ["cross-page code reassignment", (p) => { p[1].instances[0].code = p[0].instances[0].code; }, /one-to-one/],
    ["cross-page session reassignment", (p) => { p[1].instances[0].sessionId = p[0].instances[0].sessionId; }, /one-to-one/],
    ["cycle", (p) => { p[1].next = sourceFixture.entryUrl; }, /cyclic/],
    ["fragment cycle", (p) => { p[1].next = `${sourceFixture.entryUrl}#again`; }, /cyclic/],
    ["self cycle", (p) => { p[0].next = sourceFixture.entryUrl; }, /cyclic/],
  ]) {
    await t.test(label, async () => {
      const input = setup();
      change(input.pages);
      await assert.rejects(ingestCatalog(input), error);
      assert.ok(input.calls.length <= 2);
    });
  }
});

test("ING-004: page and request bounds are enforced before another getter call", async () => {
  const input = setup();
  input.source.limits.maxPages = 1;
  input.source.limits.maxRequests = 1;
  await assert.rejects(ingestCatalog(input), /page\/request limit exhausted.*next:null/);
  assert.equal(input.calls.length, 1);
  input.source.limits.maxPages = 2;
  await assert.rejects(ingestCatalog(input), /maxPages cannot exceed maxRequests/);
  input.source.limits.maxRequests = 10001;
  await assert.rejects(ingestCatalog(input), /source contract/);
});

test("ING-002/004: empty terminal pages validate their own provenance without fabricating a row", async () => {
  const input = setup();
  input.pages.forEach((page) => { page.total = 1; });
  input.pages[1].instances = [];
  const result = await ingestCatalog(input);
  assert.deepEqual(result.reconciliation, {
    pages: 2, fetched: 1, accepted: 1, rejected: 0, duplicates: 0, expectedTotal: 1,
  });
  assert.deepEqual(result.catalog.instances, firstPage.instances);
  assert.equal(result.catalog.provenance.retrievedAt, retrievedTimes[1]);
  const getter = input.getPage;
  input.getPage = async (url) => {
    const response = await getter(url);
    if (url === firstPage.next) response.retrievedAt = "invalid";
    return response;
  };
  await assert.rejects(ingestCatalog(input), /provenance contract.*retrievedAt/);
});

test("ING-002/004: all rows retain P1 schema and semantic guards, without silent rejection", async (t) => {
  for (const [label, change] of [
    ["empty ID", (row) => { row.id = ""; }],
    ["missing enriched field", (row) => { delete row.attendance; }],
    ["unknown field", (row) => { row.discardMe = true; }],
    ["invalid duration", (row) => { row.duration = 20; }],
    ["invalid status", (row) => { row.status = "disappeared"; }],
    ["invalid official link", (row) => { row.officialUrl = "javascript:alert(1)"; }],
    ["invalid timestamp", (row) => { row.start = "2027-02-30T12:00:00Z"; }],
    ["unsupported attendance claim", (row) => { row.attendance.liveOnline.value = true; }],
    ["partial schedule", (row) => { row.end = null; }],
    ["invalid title", (row) => { row.title = ""; }],
  ]) {
    await t.test(label, async () => {
      const input = setup();
      const invalid = clone(input.pages[0].instances[0]);
      invalid.id = "critical-invalid";
      change(invalid);
      input.pages[0].instances.push(invalid);
      input.pages.forEach((page) => { page.total = 3; });
      await assert.rejects(ingestCatalog(input));
      assert.equal(input.calls.length, 1, "must fail closed rather than count a rejected row");
    });
  }
});

test("ING-002: response byte, JSON, URL, hash and provenance guards apply to injected responses", async (t) => {
  for (const [label, mutate, error] of [
    ["not a response", () => null, /no page response/],
    ["body is not JSON text", (r) => ({ ...r, body: {} }), /JSON string/],
    ["invalid JSON", (r) => ({ ...r, body: "{", rawHash: hash("{") }), /not valid normalized-v1 JSON/],
    ["array JSON", (r) => ({ ...r, body: "[]", rawHash: hash("[]") }), /normalized-v1 object/],
    ["null JSON", (r) => ({ ...r, body: "null", rawHash: hash("null") }), /normalized-v1 object/],
    ["hash mismatch", (r) => ({ ...r, rawHash: "0".repeat(64) }), /rawHash/],
    ["bad retrieval time", (r) => ({ ...r, retrievedAt: "yesterday" }), /retrievedAt/],
    ["missing retrieval time", (r) => ({ ...r, retrievedAt: undefined }), /retrievedAt/],
    ["foreign response URL", (r) => ({ ...r, url: "https://other.example.com/" }), /allowlist/],
    ["unreviewed response port", (r) => ({ ...r, url: "https://example.microsoft.com:8443/" }), /host\/port allowlist/],
  ]) {
    await t.test(label, async () => {
      const input = setup();
      const getter = input.getPage;
      input.getPage = async (url) => mutate(await getter(url));
      await assert.rejects(ingestCatalog(input), error);
    });
  }
  const input = setup();
  input.source.limits.maxResponseBytes = 1;
  await assert.rejects(ingestCatalog(input), /maxResponseBytes/);
  input.source.limits.maxResponseBytes = 100000;
  input.pages.forEach((page) => { page.sourceUpdatedAt = "2026-02-30T00:00:00Z"; });
  await assert.rejects(ingestCatalog(input), /sourceUpdatedAt/);
  input.source.entryUrl = "https://example.microsoft.com:8443/builders/sessions";
  await assert.rejects(ingestCatalog(input), /host\/port allowlist/);
});

test("ING-004: repeated bodies and redirected URLs are not distinct catalog pages", async () => {
  const input = setup();
  const getter = input.getPage;
  let firstResponse;
  input.getPage = async (url) => {
    const response = await getter(url);
    if (!firstResponse) {
      firstResponse = response;
      return response;
    }
    return { ...firstResponse, url };
  };
  await assert.rejects(ingestCatalog(input), /duplicate page body/);
  const redirected = setup();
  const redirectGetter = redirected.getPage;
  redirected.getPage = async (url) => {
    const response = await redirectGetter(url);
    return { ...response, url: sourceFixture.entryUrl };
  };
  await assert.rejects(ingestCatalog(redirected), /cyclic redirected/);
});

test("ING-005: title/time updates and explicit cancellations retain IDs and report the full diff", async () => {
  const previous = (await ingestCatalog(setup())).catalog;
  const original = clone(previous);
  const input = setup();
  const scheduled = input.pages[0].instances[0];
  Object.assign(scheduled, {
    title: "Updated architecture session", start: "2027-03-14T18:00:00Z",
    end: "2027-03-14T19:00:00Z", location: "Room B",
  });
  input.pages[1].instances[0].status = "canceled";
  const result = await ingestCatalog({ ...input, previous });
  assert.deepEqual(result.diff, {
    added: [], changed: ["occurrence-1", "occurrence-2"], missing: [], canceled: ["occurrence-2"],
  });
  assert.deepEqual(result.diff, compareCatalogs(previous, result.catalog));
  assert.equal(result.catalog.instances[1].status, "canceled");
  assert.deepEqual(previous, original);
  result.catalog.instances[0].title = "Caller-owned update";
  assert.deepEqual(previous, original);
});

test("ING-005: missing rows, even with no count drop, block replacement and never imply cancellation", async () => {
  const previous = (await ingestCatalog(setup())).catalog;
  const original = clone(previous);
  const smaller = setup();
  Object.assign(smaller.pages[0], { total: 1, next: null });
  await assert.rejects(ingestCatalog({ ...smaller, previous }), /missing.*occurrence-2.*absence is not cancellation/);
  const replaced = setup();
  replaced.pages[1].instances[0].id = "replacement";
  await assert.rejects(ingestCatalog({ ...replaced, previous }), /missing.*occurrence-2/);
  assert.deepEqual(previous, original);
});

test("ING-005: additions are allowed; all old/new identity reassignment guards are reused", async () => {
  const initial = setup();
  Object.assign(initial.pages[0], { total: 1, next: null });
  const previous = (await ingestCatalog(initial)).catalog;
  const input = setup();
  assert.deepEqual((await ingestCatalog({ ...input, previous })).diff, {
    added: ["occurrence-2"], changed: [], missing: [], canceled: [],
  });
  for (const change of [
    (row) => { row.sessionId = "different-session"; },
    (row) => { row.code = "DIFFERENT"; },
  ]) {
    const reassigned = setup();
    change(reassigned.pages[0].instances[0]);
    await assert.rejects(ingestCatalog({ ...reassigned, previous }), /identity/);
  }
  previous.event.id = "another-edition";
  await assert.rejects(ingestCatalog({ ...setup(), previous }), /event identity/);
  previous.instances[0].attendance.liveOnline.value = true;
  await assert.rejects(ingestCatalog({ ...setup(), previous }), /catalog contract/);
});

test("ING-006: unchanged facts have stable semantic hashes despite retrieval and raw-byte churn", async () => {
  const first = await ingestCatalog(setup());
  const input = setup();
  input.pages.forEach((page) => {
    page.sourceUpdatedAt = "2026-12-03T00:00:00Z";
    for (const fact of Object.values(page.instances[0].attendance)) {
      if (fact.evidence) fact.evidence.observedAt = "2026-12-05T00:00:00Z";
    }
  });
  const getter = input.getPage;
  input.getPage = async (url) => {
    const response = await getter(url);
    const body = `\n${response.body}\n`;
    return { ...response, body, rawHash: hash(body), retrievedAt: "2026-12-05T18:00:00Z" };
  };
  const result = await ingestCatalog({ ...input, previous: first.catalog });
  assert.equal(result.snapshotHash, first.snapshotHash);
  assert.equal(result.evidenceHash, first.evidenceHash);
  assert.notEqual(result.catalog.provenance.rawHash, first.catalog.provenance.rawHash);
  assert.notEqual(result.catalog.provenance.retrievedAt, first.catalog.provenance.retrievedAt);
  assert.deepEqual(result.diff, { added: [], changed: [], missing: [], canceled: [] });
  assert.equal((await ingestCatalog(input)).catalog.provenance.rawHash, result.catalog.provenance.rawHash);
});

test("ING-006: schedule-only changes affect snapshot but not recommendation evidence", async () => {
  const before = await ingestCatalog(setup());
  const input = setup();
  Object.assign(input.pages[0].instances[0], {
    start: "2027-03-14T18:00:00Z", end: "2027-03-14T19:00:00Z", location: "Room C",
  });
  const after = await ingestCatalog(input);
  assert.notEqual(after.snapshotHash, before.snapshotHash);
  assert.equal(after.evidenceHash, before.evidenceHash);
  input.pages[0].instances[0].status = "canceled";
  assert.notEqual((await ingestCatalog(input)).evidenceHash, before.evidenceHash);
});

test("ING-006: source errors propagate without mutating the last good catalog", async () => {
  const previous = (await ingestCatalog(setup())).catalog;
  const saved = clone(previous);
  const input = setup();
  const getter = input.getPage;
  const outage = new Error("Synthetic source outage");
  input.getPage = async (url) => {
    if (url === firstPage.next) throw outage;
    return getter(url);
  };
  await assert.rejects(ingestCatalog({ ...input, previous }), (error) => error === outage);
  assert.deepEqual(previous, saved);
});

test("ING-001 CLI: imports are inert and invalid invocation/access produces only stderr", () => {
  const cli = new URL("../scripts/automation/ingest.mjs", import.meta.url);
  const imported = spawnSync(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(cli.href)});`], {
    encoding: "utf8",
  });
  assert.equal(imported.status, 0, imported.stderr);
  assert.equal(imported.stdout, "");
  assert.equal(imported.stderr, "");
  for (const [args, expected] of [
    [[], /Usage:.*SOURCE EVENT/],
    [[fileURLToPath(new URL("source.json", fixtures)), fileURLToPath(new URL("event.json", fixtures))], /approved.*accessReview/],
    [["one", "two", "three", "four"], /Usage:/],
  ]) {
    const failed = spawnSync(process.execPath, [fileURLToPath(cli), ...args], { encoding: "utf8" });
    assert.equal(failed.status, 1);
    assert.equal(failed.stdout, "");
    assert.match(failed.stderr, expected);
  }
});

test("ING-001 CLI: offline response fixture emits exactly one complete JSON result", async () => {
  const cli = fileURLToPath(new URL("../scripts/automation/ingest.mjs", import.meta.url));
  const fixturePath = (name) => fileURLToPath(new URL(name, fixtures));
  const expected = await ingestCatalog(setup());
  const responses = JSON.parse(await readFile(new URL("responses.json", fixtures), "utf8"));
  for (const [index, response] of Object.values(responses).entries()) {
    assert.deepEqual(JSON.parse(response.body), [firstPage, lastPage][index]);
    assert.equal(response.rawHash, hash(response.body));
  }
  for (const previous of [[], [fixturePath("../catalog.v1.json")]]) {
    const result = spawnSync(process.execPath, [
      cli, fixturePath("source.json"), fixturePath("event.json"), ...previous,
      "--offline", fixturePath("responses.json"),
    ], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.equal(result.stdout.trim().split("\n").length, 1);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.mode, "offline");
    assert.deepEqual(parsed.catalog, expected.catalog);
    assert.deepEqual(parsed.reconciliation, expected.reconciliation);
    assert.equal(parsed.snapshotHash, expected.snapshotHash);
    if (previous.length) {
      assert.deepEqual(parsed.diff, {
        added: ["occurrence-2"], changed: ["occurrence-1"], missing: [], canceled: [],
      });
    } else {
      assert.equal(parsed.diff, null);
    }
  }
});

test("ING-001 CLI: malformed offline arguments/maps and missing responses fail without stdout", () => {
  const cli = fileURLToPath(new URL("../scripts/automation/ingest.mjs", import.meta.url));
  const fixturePath = (name) => fileURLToPath(new URL(name, fixtures));
  const files = [fixturePath("source.json"), fixturePath("event.json")];
  for (const [args, error] of [
    [[...files, "--offline"], /Usage:/],
    [[...files, "--offline", ""], /Usage:/],
    [[...files, "--offline", fixturePath("responses.json"), "extra"], /Usage:/],
    [[...files, "--offline", "--offline"], /Usage:/],
    [[...files, "--unknown"], /Usage:/],
    [[...files, "--offline", fixturePath("responses-array.json")], /explicit JSON object/],
    [[...files, "--offline", fixturePath("responses-empty.json")], /No offline response for requested URL/],
  ]) {
    const failed = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
    assert.equal(failed.status, 1);
    assert.equal(failed.stdout, "");
    assert.match(failed.stderr, error);
  }
});
