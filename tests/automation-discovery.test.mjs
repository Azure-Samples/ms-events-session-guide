import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverEvents } from "../scripts/automation/discovery.mjs";

const html = await readFile(new URL("./fixtures/automation/discovery/events.html", import.meta.url), "utf8");
const entry = (id = "fixture-events") => ({
  adapter: "jsonld-events",
  source: {
    schemaVersion: 1, id, version: "1.0.0", capability: "discovery",
    entryUrl: "https://events.microsoft.com/fixtures", allowedHosts: ["events.microsoft.com"],
    limits: { maxRequests: 10, maxPages: 5, maxResponseBytes: 100000, timeoutMs: 1000 },
    accessReview: { status: "pending", reviewedAt: null },
  },
});
const page = (body = html) => ({
  url: entry().source.entryUrl, body, rawHash: createHash("sha256").update(body).digest("hex"), headers: {},
  retrievedAt: "2026-12-04T18:00:00Z",
});
const run = (options = {}) => discoverEvents({
  registry: { schemaVersion: 1, sources: [entry()] }, mode: "offline",
  now: new Date("2026-12-04T18:00:00Z"), getPage: async () => page(), ...options,
});

test("DISC-002: discovers relevant candidates, preserves unknown dates, excludes proven past/irrelevant events", async () => {
  const result = await run();
  assert.equal(result.complete, true);
  assert.equal(result.mode, "offline");
  assert.equal(result.candidates.length, 2);
  const upcoming = result.candidates.find((c) => c.name === "Software product architecture");
  assert.equal(upcoming.startDate, "2027-03-14");
  assert.equal(upcoming.timeZone, "America/Los_Angeles");
  assert.equal(upcoming.state, "needs-review");
  const unknown = result.candidates.find((c) => c.name === "Developer security workshop");
  assert.equal(unknown.startDate, null);
  assert.equal(unknown.timeZone, null);
  assert.equal(result.sources[0].evaluated, 4);
  assert.equal(result.sources[0].irrelevant, 1);
  assert.equal(result.sources[0].past, 1);
  // Human labels: the two proposed records are the two relevant/non-past candidates.
  assert.equal(result.candidates.filter((c) => /architecture|security/.test(c.name)).length / result.candidates.length, 1);
});

test("DISC-003/004: no-op rediscovery preserves review decisions and avoids retrieval churn", async () => {
  const initial = await run();
  const previous = initial.candidates.map((candidate) => ({
    ...candidate, state: "rejected", decisionReason: "Reviewed as outside current priorities",
  }));
  const saved = structuredClone(previous);
  const result = await run({ previous });
  assert.deepEqual(result.candidates, previous);
  assert.deepEqual(previous, saved);
  assert.deepEqual(result.sources[0].added, []);
  assert.deepEqual(result.sources[0].changed, []);
});

test("DISC-004: changed source facts invalidate acceptance, but do not reopen rejected candidates", async () => {
  const initial = await run();
  const previous = initial.candidates.map((candidate) => ({ ...candidate, state: "accepted", decisionReason: "Reviewed fit" }));
  const changedHtml = html.replace("Software product architecture", "Software product architecture updated");
  const result = await run({ previous, getPage: async () => page(changedHtml) });
  assert.equal(result.candidates.find((c) => c.name.endsWith("updated")).state, "needs-review");
  previous.forEach((c) => { c.state = "rejected"; c.decisionReason = "Do not include"; });
  const rejected = await run({ previous, getPage: async () => page(changedHtml) });
  assert.ok(rejected.candidates.every((c) => c.state === "rejected"));
});

test("DISC-003: equivalent identities deduplicate across sources, distinct editions stay distinct", async () => {
  const result = await run({ registry: { schemaVersion: 1, sources: [entry("one"), entry("two")] } });
  assert.equal(result.candidates.length, 2);
  assert.deepEqual(result.sources[1].added, []);
  const distinct = await run({ getPage: async () => page(html.replaceAll("dev-2027", "dev-2028").replaceAll("2027-03", "2028-03")) });
  assert.notEqual(result.candidates.find((c) => c.name.includes("architecture")).id,
    distinct.candidates.find((c) => c.name.includes("architecture")).id);
});

test("DISC-001/005: live unapproved sources are blocked without a request; partial failures retain prior state", async () => {
  let called = false;
  const previous = (await run()).candidates;
  const blocked = await run({ previous, mode: "live", getPage: async () => { called = true; return page(); } });
  assert.equal(called, false);
  assert.equal(blocked.complete, false);
  assert.equal(blocked.sources[0].status, "blocked");
  assert.deepEqual(blocked.candidates, previous);
  const failed = await run({ previous, getPage: async () => { throw new Error("Source unavailable"); } });
  assert.equal(failed.complete, false);
  assert.deepEqual(failed.candidates, previous);
  assert.equal(failed.sources[0].status, "failed");
});

test("DISC-005: stale page config, invalid JSON-LD and ambiguous edition IDs cannot replace state", async () => {
  const previous = (await run()).candidates;
  for (const body of [
    '<script type="application/json">{"schedulerYear":2026,"promoYear":2027}</script>',
    '<script type="application/ld+json">{bad}</script>',
    '<script type="application/ld+json">[{"@type":"Event","@id":"https://events.microsoft.com/one","url":"https://events.microsoft.com/one","name":"Developer 2027"},{"@type":"Event","@id":"https://events.microsoft.com/one","url":"https://events.microsoft.com/one","name":"Developer 2028"}]</script>',
  ]) {
    const result = await run({ previous, getPage: async () => page(body) });
    assert.equal(result.complete, false);
    assert.deepEqual(result.candidates, previous);
  }
});

test("DISC-002: inclusive local event end dates are not treated as UTC expiry", async () => {
  const nearMidnight = html.replaceAll("2027-03-14", "2026-12-03").replaceAll("2027-03-15", "2026-12-03");
  const result = await run({ now: new Date("2026-12-04T01:00:00Z"), getPage: async () => page(nearMidnight) });
  assert.ok(result.candidates.some((c) => c.name === "Software product architecture"));
});

test("DISC-003/005: cross-year reused identities block atomically and invalid dates/hashes fail", async () => {
  const previous = (await run()).candidates;
  const future = html.replaceAll("2027-03", "2028-03");
  const result = await run({ previous, getPage: async () => page(future) });
  assert.equal(result.complete, false);
  assert.deepEqual(result.candidates, previous);
  const hashMismatch = await run({ previous, getPage: async () => ({ ...page(), rawHash: "0".repeat(64) }) });
  assert.equal(hashMismatch.complete, false);
  assert.deepEqual(hashMismatch.candidates, previous);
  const invalidDate = await run({ getPage: async () => page(html.replace("2027-03-14", "2027-03-14Tgarbage")) });
  assert.equal(invalidDate.complete, false);
});

test("DISC-005 CLI: offline reports rerun without writes; invalid fixtures cannot fall back to live", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "event-discovery-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const registry = join(dir, "registry.json");
  const state = join(dir, "previous.json");
  const responses = join(dir, "responses.json");
  await writeFile(registry, JSON.stringify({ schemaVersion: 1, sources: [entry()] }));
  await writeFile(state, "[]");
  await writeFile(responses, JSON.stringify({ [entry().source.entryUrl]: page() }));
  const invoke = () => spawnSync(process.execPath, ["scripts/automation/discover.mjs", registry, state, responses,
    "--at", "2026-12-04T18:00:00Z"], { encoding: "utf8" });
  const first = invoke();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(JSON.parse(first.stdout).mode, "offline");
  assert.equal(JSON.parse(first.stdout).candidates.length, 2);
  assert.equal(await readFile(state, "utf8"), "[]");
  await writeFile(state, first.stdout);
  const repeated = invoke();
  assert.equal(repeated.status, 0, repeated.stderr);
  assert.deepEqual(JSON.parse(repeated.stdout).sources[0].added, []);
  await writeFile(responses, "null");
  const invalid = invoke();
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, "");
  assert.match(invalid.stderr, /Offline responses/);
  await writeFile(responses, JSON.stringify({ [entry().source.entryUrl]: page() }));
  for (const invalidState of [{ schemaVersion: 1 }, { schemaVersion: 2, candidates: [] }, null, {}]) {
    await writeFile(state, JSON.stringify(invalidState));
    const invalidPrevious = invoke();
    assert.equal(invalidPrevious.status, 1);
    assert.match(invalidPrevious.stderr, /Previous discovery state/);
  }
});

test("DISC-002: timestamp dates are converted to the declared event timezone", async () => {
  const body = `<script type="application/ld+json">${JSON.stringify({
    "@type": "Event", "@id": "https://events.microsoft.com/auckland", url: "https://events.microsoft.com/auckland",
    name: "Software architecture", startDate: "2026-12-04T22:00:00Z", endDate: "2026-12-04T23:00:00Z",
    eventSchedule: { scheduleTimezone: "Pacific/Auckland" },
  })}</script>`;
  const result = await run({ now: new Date("2026-12-04T12:00:00Z"), getPage: async () => page(body) });
  assert.equal(result.complete, true);
  assert.equal(result.candidates[0].endDate, "2026-12-05");
  assert.equal(result.sources[0].past, 0);
});

test("DISC-005: conflicting sources fail independently of registry order and preserve reviewed state", async () => {
  const previous = (await run()).candidates;
  const event = (status) => `<script type="application/ld+json">${JSON.stringify({
    "@type": "Event", "@id": "https://events.microsoft.com/fixtures/dev-2027",
    url: "https://events.microsoft.com/fixtures/dev-2027", name: "Software product architecture",
    startDate: "2027-03-14", endDate: "2027-03-15", eventStatus: `https://schema.org/${status}`,
  })}</script>`;
  const one = entry("one"), two = entry("two");
  one.source.entryUrl += "/one";
  two.source.entryUrl += "/two";
  for (const sources of [[one, two], [two, one]]) {
    const result = await run({
      previous, registry: { schemaVersion: 1, sources },
      getPage: async (url) => ({ ...page(event(url.endsWith("/one") ? "EventCancelled" : "EventScheduled")), url }),
    });
    assert.equal(result.complete, false);
    assert.deepEqual(result.candidates, previous);
    assert.ok(result.sources.every((report) => report.status === "failed" && /Conflicting/.test(report.error)));
  }
});
