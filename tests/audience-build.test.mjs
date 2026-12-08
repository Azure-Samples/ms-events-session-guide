import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { parse } from "parse5";
import { createCatalog } from "../assets/js/catalog.js";
import { scopeAudience, recommendedOccurrences, recommendationStatus } from "../assets/js/audiences.js";

const root = resolve(`test-results/audience-build-${process.pid}`);
const readJSON = async (path) => JSON.parse(await readFile(path, "utf8"));
const registry = await readJSON("data/audiences.json");
const third = { id: "research", slug: "researchers", label: "Researchers", version: "1.0.0", rubric: "Research systems." };
const facts = Object.fromEntries(["onsite", "liveOnline", "recording"].map((key) => [key, { value: null, evidence: null }]));
const first = {
  id: "Occ", sessionId: "session-a", code: "A", title: "Recommended session", description: "Source facts.",
  speakers: "", type: "", level: "", topics: [], delivery: [], audiences: [], viewing: [],
  start: "2030-01-02T10:00:00Z", end: "2030-01-02T11:00:00Z", duration: 60,
  location: "", officialUrl: null, attendance: facts, status: "scheduled",
};
const repeat = { ...first, id: "occ", start: "2030-01-02T12:00:00Z", end: "2030-01-02T13:00:00Z" };
const step = { code: "A", stage: "Build", why: "Understand source facts.", takeaway: "A plan." };
const path = {
  id: "launch", name: "Launch", audience: "startup", label: "Startup path", headline: "Launch a product",
  description: "Review implementation.", fit: "Product teams", outcome: "An implementation plan.", steps: [step],
};
const cases = {
  repeated: { instances: [first, repeat], steps: [step] },
  pinned: { instances: [{ ...first, start: "2030-01-02T10:00:00.000000001Z", end: "2030-01-02T11:00:00.000000001Z" }, repeat],
    steps: [{ ...step, occurrenceId: "Occ" }] },
  canceled: { instances: [{ ...first, status: "canceled" }, { ...repeat, status: "canceled" }], steps: [step] },
  unknown: { instances: [{ ...first, status: "unknown", start: null, end: null, duration: 0 }], steps: [step],
    params: { countryCode: null, city: null, venue: null, languages: null, eventGroupId: null } },
  legacy: { instances: [first, repeat], steps: [step], legacy: true },
};

function elements(html, predicate) {
  const matches = [];
  function visit(node) {
    if (node.tagName && predicate(node)) matches.push(node);
    for (const child of node.childNodes || []) visit(child);
  }
  visit(typeof html === "string" ? parse(html) : html);
  return matches;
}
const attr = (node, name) => node.attrs.find((attribute) => attribute.name === name)?.value;
const text = (node) => (node.value || "") + (node.childNodes || []).map(text).join("");
test.after(() => rm(root, { recursive: true, force: true }));

async function setup(dir, change = () => {}) {
  await mkdir(`${dir}/data`, { recursive: true });
  const audiences = structuredClone({ ...registry, audiences: [...registry.audiences, third] });
  const entries = structuredClone(cases);
  change({ audiences, entries });
  await writeFile(`${dir}/data/audiences.json`, JSON.stringify(audiences));
  for (const [id, entry] of Object.entries(entries)) {
    const meta = {
      id, name: `${id} event`, summary: "Synthetic recommendations, not model output.",
      startDate: "2030-01-02", endDate: "2030-01-05", timeZone: "UTC",
      catalogUrl: "https://example.test/catalog", registrationUrl: null, officialUrl: null,
    };
    const instances = [...entry.instances, {
      ...first, id: "unselected", sessionId: "session-b", code: "B",
      start: "2030-01-05T10:00:00Z", end: "2030-01-05T11:00:00Z",
    }];
    const catalog = entry.legacy ? { instances: instances.map(({ status, officialUrl, attendance, ...row }) => row) } : {
      schemaVersion: 1, event: meta, instances,
      provenance: {
        sourceUrl: "https://example.test/catalog", retrievedAt: "2029-12-01T12:00:00Z", sourceUpdatedAt: null,
        adapter: { id: "fixture", version: "1.0.0" },
        rawHash: "a".repeat(64),
      },
    };
    const params = {
      eventId: id, summary: meta.summary, startDate: meta.startDate, endDate: meta.endDate,
      timeZone: meta.timeZone, catalogUrl: meta.catalogUrl, catalogFormat: entry.legacy ? "normalized" : "automation-v1",
      ...(id === "repeated" ? { countryCode: "JP", city: "Tokyo", venue: "Hall", languages: ["ja"], eventGroupId: "world-tour", eventGroupName: "World Tour" } : {}),
      ...entry.params,
    };
    await mkdir(`${dir}/content/events/${id}`, { recursive: true });
    await writeFile(`${dir}/content/events/${id}/index.md`, JSON.stringify({
      title: meta.name, params, build: { publishResources: false },
    }));
    await writeFile(`${dir}/content/events/${id}/catalog.json`, JSON.stringify(catalog));
    await writeFile(`${dir}/content/events/${id}/guides.json`, JSON.stringify({
      audiences: [{ id: "startup", label: "Startup" }, { id: "research", label: "Research" }],
      paths: [{ ...path, steps: entry.steps }, { ...path, id: "research-path", name: "Research only", audience: "research", steps: entry.steps }],
      ...(Object.hasOwn(entry, "audienceRegistry") ? { audienceRegistry: entry.audienceRegistry } : {}),
    }));
  }
  await writeFile(`${dir}/hugo.toml`, `contentDir = ${JSON.stringify(`${dir}/content`)}\ndataDir = ${JSON.stringify(`${dir}/data`)}\nresourceDir = ${JSON.stringify(`${dir}/resources`)}\n`);
}

function build(dir, clock, prefix = "") {
  const out = `${dir}/public`;
  const result = spawnSync("hugo", ["--config", `hugo.toml,${dir}/hugo.toml`, "--destination", out,
    "--cacheDir", `${dir}/cache`, "--baseURL", `https://example.test${prefix}/`, "--clock", clock], {
    encoding: "utf8", env: { ...process.env, HUGO_TELEMETRY_ENABLED: "false" },
  });
  return { ...result, out };
}
async function payload(out, id) {
  const files = await readdir(`${out}/data/events/${id}`);
  return readJSON(`${out}/data/events/${id}/${files.find((name) => /^catalog\..*\.json$/.test(name))}`);
}

test("UX-004/005: root and repository-prefix routes share catalogs, scope audiences and preserve archives", async () => {
  for (const prefix of ["", "/repo"]) {
    const dir = `${root}/${prefix ? "prefix" : "root"}`;
    await setup(dir, ({ audiences, entries }) => {
      entries.repeated.audienceRegistry = structuredClone(audiences);
    });
    const { status, stderr, out } = build(dir, "2030-01-02T10:30:00Z", prefix);
    assert.equal(status, 0, stderr);
    const home = await readFile(`${out}/index.html`, "utf8");
    for (const slug of ["startups", "digital-natives", "researchers"]) {
      assert.ok(home.includes(`href="${prefix}/${slug}/"`));
      await readFile(`${out}/${slug}/index.html`, "utf8");
    }
    const audienceCards = elements(home, (node) => attr(node, "data-audience-events") !== undefined);
    assert.equal(audienceCards.length, 3);
    const startup = audienceCards.find((node) => attr(node, "data-audience-id") === "startup");
    const noEvents = audienceCards.find((node) => attr(node, "data-audience-id") === "digital-native");
    assert.match(text(startup), /3 events/);
    assert.match(text(noEvents), /No upcoming events/);
    for (const card of audienceCards) {
      const title = elements(card, (node) => node.tagName === "h3")[0];
      const count = elements(card, (node) => attr(node, "data-audience-count") !== undefined)[0];
      assert.ok(title.parentNode === count.parentNode, "Audience title and availability share one row.");
    }
    const landing = await readFile(`${out}/startups/index.html`, "utf8");
    assert.match(landing, /Events and sessions recommended for you/);
    assert.doesNotMatch(landing, /Built \d{4}-|Without JavaScript|With JavaScript|build instant|Reviewed learning paths|Saving is not registration/);
    const neutral = await readFile(`${out}/events/repeated/index.html`, "utf8");
    const scoped = await readFile(`${out}/startups/repeated/index.html`, "utf8");
    const research = await readFile(`${out}/researchers/repeated/index.html`, "utf8");
    assert.equal(attr(elements(neutral, (node) => node.tagName === "body")[0], "data-catalog"),
      attr(elements(scoped, (node) => node.tagName === "body")[0], "data-catalog"));
    assert.match(scoped, /data-guide-audience="startup"/);
    assert.match(research, /data-guide-audience="research"/);
    assert.doesNotMatch(scoped, /Research only|data-audience="research"/);
    assert.ok(scoped.includes(`href="${prefix}/events/repeated/"`));
    assert.match(scoped, /Tokyo|World Tour|Languages: ja/);
    assert.match(scoped, /Official session catalog/);
    assert.match(scoped, /Status reflects the build instant/);
    for (const html of [neutral, scoped]) {
      assert.equal(elements(html, (node) => node.tagName === "noscript").length, 1,
        "A single no-JavaScript fallback contains the official catalog link and build-time disclosure.");
      assert.match(html, /This guide needs JavaScript/);
    }
    await assert.rejects(readFile(`${out}/events/repeated/catalog.json`), /ENOENT/);
    await assert.rejects(readFile(`${out}/startups/repeated/catalog.json`), /ENOENT/);
    const model = createCatalog(scopeAudience(await payload(out, "repeated"), "startup"));
    assert.deepEqual(model.paths.map(({ id }) => id), ["launch"]);
    assert.equal(model.event.url, `${prefix}/events/repeated/`);
    const pinnedAPI = await readJSON(`${out}/api/v1/events/pinned/guides.json`);
    assert.equal(pinnedAPI.paths[0].steps[0].occurrenceId, "Occ");
    const legacyAPI = await readJSON(`${out}/api/v1/events/legacy/guides.json`);
    assert.equal(Object.hasOwn(legacyAPI.paths[0].steps[0], "occurrenceId"), false);
    const agents = await readFile(`${out}/agents.md`, "utf8");
    assert.match(agents, /Optional step\.occurrenceId pins the exact occurrence\.id/);
    assert.match(agents, /Legacy steps without occurrenceId/);
    const noMatch = await readFile(`${out}/digital-natives/index.html`, "utf8");
    assert.match(noMatch, /No upcoming events for this audience yet/);
    assert.equal(elements(noMatch, (node) => attr(node, "data-recommendation") !== undefined).length, 0);
  }
});

test("UX-005: build visibility and browser lifecycle agree at start, repeat gaps, exact end and archive clocks", async () => {
  const dir = `${root}/clocks`;
  await setup(dir);
  for (const [clock, expected] of [
    ["2030-01-02T09:00:00Z", ["upcoming", "upcoming", "unknown", "unknown", "upcoming"]],
    ["2030-01-02T10:00:00Z", ["ongoing", "ongoing", "unknown", "unknown", "ongoing"]],
    ["2030-01-02T11:00:00Z", ["upcoming", "ended", "unknown", "unknown", "upcoming"]],
    ["2030-01-02T13:00:00Z", ["ended", "ended", "unknown", "unknown", "ended"]],
    ["2031-01-01T00:00:00Z", ["ended", "ended", "unknown", "unknown", "ended"]],
  ]) {
    const { status, stderr, out } = build(dir, clock);
    assert.equal(status, 0, stderr);
    const html = await readFile(`${out}/startups/index.html`, "utf8");
    const home = await readFile(`${out}/index.html`, "utf8");
    const startupCard = elements(home, (node) => attr(node, "data-audience-id") === "startup")[0];
    const activeCount = expected.filter((status) => ["upcoming", "ongoing"].includes(status)).length;
    assert.match(text(startupCard), new RegExp(activeCount ? `${activeCount} events?\\b` : "No upcoming events"));
    const cards = elements(html, (node) => attr(node, "data-recommendation") !== undefined);
    assert.equal(cards.length, 5, "expired/future entries remain available for browser-clock aging");
    for (const [index, id] of Object.keys(cases).entries()) {
      const card = cards.find((node) => text(node).includes(`${id} event`));
      const data = createCatalog(scopeAudience(await payload(out, id), "startup"));
      assert.equal(recommendationStatus(recommendedOccurrences(data), Date.parse(clock)), expected[index], `${id} at ${clock}`);
      assert.equal(recommendationStatus(JSON.parse(attr(card, "data-recommendation")), Date.parse(clock)), expected[index]);
      assert.equal(attr(card, "hidden") === undefined, ["ongoing", "upcoming"].includes(expected[index]), `${id} build visibility`);
    }
    const archived = await readFile(`${out}/startups/pinned/index.html`, "utf8");
    if (clock >= "2030-01-02T11") assert.match(archived, /Event ended/);
    assert.match(archived, /id="save-path"/);
  }
});

test("UX-004: invalid global configuration, selected occurrences and optional source facts reject builds", async () => {
  const mutations = [
    [({ audiences }) => { audiences.audiences[1].slug = "startups"; }, /invalid, reserved or duplicate/],
    [({ audiences }) => { audiences.audiences[0].slug = "events"; }, /invalid, reserved or duplicate/],
    [({ audiences }) => { audiences.audiences[0].slug = "css"; }, /invalid, reserved or duplicate/],
    [({ audiences }) => { audiences.audiences[0].rubric = ""; }, /rubric must be nonempty/],
    [({ audiences }) => { audiences.audiences.pop(); }, /not registered in data\/audiences.json/],
    [({ entries }) => { entries.pinned.steps[0].occurrenceId = "missing"; }, /invalid occurrenceId/],
    [({ entries }) => { entries.pinned.steps[0].occurrenceId = "unselected"; }, /invalid occurrenceId/],
    [({ entries }) => { entries.pinned.params = { countryCode: "japan" }; }, /countryCode/],
    [({ entries }) => { entries.pinned.params = { languages: ["日本語"] }; }, /languages/],
    [({ entries }) => { entries.pinned.params = { languages: "" }; }, /languages/],
  ];
  for (const [index, [change, error]] of mutations.entries()) {
    const dir = `${root}/invalid-${index}`;
    await setup(dir, change);
    const result = build(dir, "2030-01-02T10:30:00Z");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, error);
  }
});

test("UX-004: one active event has a singular homepage label without requiring JavaScript", async () => {
  const dir = `${root}/single-event-count`;
  await setup(dir, ({ entries }) => {
    delete entries.pinned;
    delete entries.legacy;
  });
  const { status, stderr, out } = build(dir, "2030-01-02T10:30:00Z");
  assert.equal(status, 0, stderr);
  const home = await readFile(`${out}/index.html`, "utf8");
  const card = elements(home, (node) => attr(node, "data-audience-id") === "startup")[0];
  assert.match(text(card), /\b1 event\b/);
  assert.doesNotMatch(text(card), /\b1 events\b/);
});

test("GUIDE-003/007: a prepared audience registry binding cannot survive changed definitions or routes", async () => {
  for (const [field, value] of [
    ["id", "other-audience"], ["slug", "new-startups"], ["label", "New startup label"],
    ["version", "2.0.0"], ["rubric", "A different reviewed need."],
  ]) {
    const dir = `${root}/binding-${field}`;
    await setup(dir, ({ audiences, entries }) => {
      entries.repeated.audienceRegistry = structuredClone(audiences);
      audiences.audiences[field === "id" ? 1 : 0][field] = value;
    });
    const result = build(dir, "2030-01-02T10:30:00Z");
    assert.notEqual(result.status, 0, field);
    assert.match(result.stderr, /audienceRegistry does not match.*renew the reviewed audience assessment and guide approval/);
  }
  const dir = `${root}/binding-null`;
  await setup(dir, ({ entries }) => { entries.repeated.audienceRegistry = null; });
  const result = build(dir, "2030-01-02T10:30:00Z");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /audienceRegistry does not match/);
});
