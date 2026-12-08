import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import ICAL from "ical.js";
import { validateOfficialURL, validateProvenance, validateSessionFacts } from "../assets/js/session-facts.js";
import { createCatalog, calendarExport, calendarSessions, dateKey, isScheduled, preferredInstance } from "../assets/js/catalog.js";
import { snapshotSession, encodeGuide, decodeGuide } from "../assets/js/guides.js";
import { LEGACY_EVENT, validateEvent } from "../assets/js/event-context.js";

const fixture = JSON.parse(await readFile(new URL("./fixtures/automation/catalog.v1.json", import.meta.url), "utf8"));
const clone = (value) => structuredClone(value);
const session = (overrides = {}) => ({
  ...clone(fixture.instances[0]),
  start: fixture.instances[0].start ?? "", end: fixture.instances[0].end ?? "", ...overrides,
});
const unknown = () => ({ value: null, evidence: null });
const evidence = (overrides = {}) => ({
  url: "https://example.microsoft.com/session?source=official&lang=en",
  observedAt: "2026-12-04T18:00:00Z",
  excerpt: "Live attendance is available.", ...overrides,
});
const known = (value) => ({ value, evidence: evidence() });

test("event catalog and optional official links reject encoded controls before calendar export", () => {
  const invalid = "https://example.microsoft.com/sessions?q=a%0Ab";
  assert.throws(() => validateEvent({ ...LEGACY_EVENT, catalogUrl: invalid }), /Event catalog URL/);
  assert.throws(() => validateEvent({ ...LEGACY_EVENT, officialUrl: invalid }), /Event official URL/);
});
const enriched = (overrides = {}) => session({
  attendance: { onsite: known(false), liveOnline: known(true), recording: unknown() }, ...overrides,
});
const payload = (instances = [session()], provenance = clone(fixture.provenance)) => ({
  instances, provenance, guide: { paths: [] }, updated: "",
});
const guide = (item, version = 2) => ({
  version, ...(version === 2 ? { eventId: "builders-2027" } : {}),
  title: "Immutable guide", summary: "", steps: [{ session: item, note: "PRIVATE_NOTE" }],
});

test("P1 browser facts and provenance validate without inferring live attendance from Online", () => {
  const data = createCatalog(payload());
  const item = data.instanceById.get(session().id);
  assert.deepEqual(item.attendance, fixture.instances[0].attendance);
  assert.deepEqual(item.delivery, ["Online"]);
  assert.equal(item.attendance.liveOnline.value, null);
  assert.equal(item.officialUrl, fixture.instances[0].officialUrl);
  assert.equal(item.status, "scheduled");
  assert.deepEqual(data.provenance, fixture.provenance);
  assert.ok(Object.isFrozen(data.provenance.adapter));
  assert.ok(Object.isFrozen(item.attendance.liveOnline));
  assert.deepEqual(validateSessionFacts(enriched()).attendance.liveOnline, known(true));
});

test("optional official event URL uses existing HTTPS guards without changing legacy event shapes", () => {
  assert.deepEqual(validateEvent(LEGACY_EVENT), LEGACY_EVENT);
  assert.deepEqual(Object.keys(validateEvent({ ...LEGACY_EVENT, officialUrl: undefined })), Object.keys(LEGACY_EVENT));
  const event = { ...LEGACY_EVENT, officialUrl: "https://example.microsoft.com/builders?edition=2027&lang=en" };
  assert.deepEqual(validateEvent(event), event);
  const data = createCatalog({
    ...payload(), event,
    guide: {
      audiences: [{ id: "builders", label: "Builders" }],
      paths: [{ id: "start", name: "Start building", audience: "builders", steps: [{ code: session().code }] }],
    },
  });
  assert.equal(data.event.officialUrl, event.officialUrl);
  assert.deepEqual(data.provenance, fixture.provenance);
  for (const officialUrl of [
    null, "", "/builders", "//example.microsoft.com/builders", "http://example.microsoft.com/builders",
    "javascript:alert(1)", "https://user:secret@example.microsoft.com/builders",
    "https://example.microsoft.com/\r\nbad", "https://example.microsoft.com/\u007f",
    "https://example.microsoft.com\\builders", "https://",
  ]) assert.throws(() => validateEvent({ ...LEGACY_EVENT, officialUrl }), /official URL/);
});

test("enrichment is optional but all three fields and all exact nested fact shapes are required", () => {
  const legacy = session();
  for (const key of ["officialUrl", "status", "attendance"]) delete legacy[key];
  assert.deepEqual(validateSessionFacts(legacy), {});
  const data = payload([legacy]);
  delete data.provenance;
  assert.equal(createCatalog(data).instanceById.get(legacy.id), legacy);
  assert.equal(Object.hasOwn(createCatalog(data), "provenance"), false);
  for (const key of ["officialUrl", "status", "attendance"]) {
    const invalid = session();
    delete invalid[key];
    assert.throws(() => createCatalog(payload([invalid])));
    assert.throws(() => snapshotSession(invalid));
  }
  for (const attendance of [
    null, [], {}, { onsite: unknown(), liveOnline: unknown() },
    { ...session().attendance, extra: unknown() },
    { ...session().attendance, onsite: { value: true, evidence: null } },
    { ...session().attendance, onsite: { value: false, evidence: null } },
    { ...session().attendance, onsite: { value: null, evidence: evidence() } },
    { ...session().attendance, onsite: { value: "false", evidence: evidence() } },
    { ...session().attendance, onsite: { value: null } },
    { ...session().attendance, onsite: { ...unknown(), extra: true } },
  ]) {
    assert.throws(() => validateSessionFacts(session({ attendance })));
  }
  assert.equal(validateSessionFacts(session({ officialUrl: null })).officialUrl, null);
});

test("facts reject unsafe URLs, unbounded evidence, impossible dates, and inconsistent schedules", () => {
  for (const url of [
    "", "/sessions/one", "//example.com/one", "http://example.com", "javascript:alert(1)",
    "https://user:password@example.com", "https://example.com/\r\nATTENDEE:bad",
    "https://example.com/%0d%0aATTENDEE:bad", "https://example.com/\u007f",
    "https://example.com/\u0085", "https://example.com\\@evil.test",
    "https://example.com/<img>", `https://example.com/${"a".repeat(4096)}`,
  ]) {
    assert.throws(() => validateOfficialURL(url));
    assert.throws(() => createCatalog(payload([session({ officialUrl: url })])));
    assert.throws(() => snapshotSession(enriched({
      attendance: { onsite: unknown(), liveOnline: { value: true, evidence: evidence({ url }) }, recording: unknown() },
    })));
  }
  for (const change of [
    { excerpt: "" }, { excerpt: " \n " }, { excerpt: "a".repeat(2001) },
    { observedAt: "" }, { observedAt: "2027-02-29T18:00:00Z" },
    { observedAt: "2026-12-04" }, { observedAt: "2026-12-04T24:00:00Z" },
    { observedAt: "2026-12-04T18:00:00+24:00" }, { observedAt: "0001-01-01T00:00:00Z" },
    { url: null }, { extra: "not P1" },
  ]) {
    assert.throws(() => validateSessionFacts(session({
      attendance: { onsite: { value: false, evidence: evidence(change) }, liveOnline: unknown(), recording: unknown() },
    })));
  }
  for (const change of [
    { status: "cancelled" }, { status: null }, { officialUrl: undefined },
    { status: "scheduled", start: "", end: "" }, { status: "unscheduled" },
    { start: "2027-02-29T01:30:00-08:00" }, { start: null, end: null },
    { start: "" }, { end: "2027-03-14T01:00:00-08:00" }, { duration: 61 },
    { duration: 1441 }, { duration: 0.5 },
  ]) assert.throws(() => validateSessionFacts(session(change)));
  for (const status of ["canceled", "unknown"]) {
    assert.equal(isScheduled(session({ status })), true, "status does not redefine valid time");
    assert.equal(validateSessionFacts(session({ status })).status, status);
    assert.equal(validateSessionFacts(session({ status, start: "", end: "", duration: 0 })).status, status);
  }
});

test("provenance requires the complete bounded P1 shape, dates, source link, adapter, and hash", () => {
  assert.deepEqual(validateProvenance(fixture.provenance), fixture.provenance);
  const missing = clone(fixture.provenance);
  delete missing.sourceUpdatedAt;
  for (const provenance of [
    null, [], {}, missing,
    { ...fixture.provenance, extra: true },
    { ...fixture.provenance, sourceUrl: "https://user:secret@example.com" },
    { ...fixture.provenance, retrievedAt: "yesterday" },
    { ...fixture.provenance, sourceUpdatedAt: "2026-02-30T12:00:00Z" },
    { ...fixture.provenance, rawHash: "A".repeat(64) },
    { ...fixture.provenance, adapter: { id: "bad/id", version: "1.0.0" } },
    { ...fixture.provenance, adapter: { id: "good", version: "v1" } },
    { ...fixture.provenance, adapter: { id: "a".repeat(81), version: "1.0.0" } },
    { ...fixture.provenance, adapter: { id: "good", version: "1.0.0", extra: true } },
  ]) assert.throws(() => createCatalog(payload([session()], provenance)));
  const dated = { ...clone(fixture.provenance), sourceUpdatedAt: "2026-12-03T18:00:00Z" };
  assert.deepEqual(validateProvenance(dated), dated);
});

test("all nested immutable facts survive v1/v2 shares, edits, reloads, and changed catalogs", async () => {
  for (const version of [1, 2]) {
    const original = enriched();
    original.attendance.recording = known(false);
    const expected = clone(original);
    const snapshot = snapshotSession(original);
    for (const key of ["onsite", "liveOnline", "recording"]) {
      assert.notEqual(snapshot.attendance[key], original.attendance[key]);
      assert.notEqual(snapshot.attendance[key].evidence, original.attendance[key].evidence);
      assert.ok(Object.isFrozen(snapshot.attendance[key]));
      assert.ok(Object.isFrozen(snapshot.attendance[key].evidence));
    }
    assert.ok(Object.isFrozen(snapshot.attendance));
    const token = await encodeGuide(guide(snapshot, version));
    original.status = "canceled";
    original.officialUrl = "https://example.microsoft.com/changed";
    original.attendance.liveOnline.value = false;
    original.attendance.liveOnline.evidence.excerpt = "Changed source facts";
    createCatalog(payload([original]));
    const decoded = await decodeGuide(token);
    assert.deepEqual(decoded.steps[0].session, expected);
    const reloaded = await decodeGuide(await encodeGuide(JSON.parse(JSON.stringify(decoded))));
    assert.deepEqual(reloaded.steps[0].session, expected);
    assert.throws(() => { reloaded.steps[0].session.attendance.liveOnline.evidence.url = "bad"; }, TypeError);
  }
});

test("legacy snapshot keys and existing ID/text/label share limits remain unchanged", async () => {
  const legacy = session();
  for (const key of ["officialUrl", "status", "attendance"]) delete legacy[key];
  const expectedKeys = ["id", "sessionId", "code", "title", "description", "speakers", "type",
    "level", "topics", "delivery", "audiences", "viewing", "start", "end", "duration", "location"];
  assert.deepEqual(Object.keys(snapshotSession(legacy)), expectedKeys);
  for (const version of [1, 2]) {
    assert.deepEqual((await decodeGuide(await encodeGuide(guide(legacy, version)))).steps[0].session, legacy);
  }
  for (const item of [legacy, session()]) {
    for (const changes of [
      { id: "a".repeat(201) }, { sessionId: "a".repeat(201) }, { id: "bad/id" },
      { title: "a".repeat(501) }, { description: "a".repeat(8001) }, { topics: Array(51).fill("a") },
    ]) assert.throws(() => snapshotSession({ ...item, ...changes }));
  }
});

test("independent calendar parser reads exact direct/fallback URLs, reminders, repeat UIDs and DST instants", () => {
  const direct = enriched({
    title: "Café 🚀, APIs; \\\nATTENDEE:unsafe",
    description: "First\r\nSecond; compare, then \\ build.\n" + "開発 🚀 ".repeat(50),
    officialUrl: "https://example.microsoft.com/session?a=1,2;b=3&long=" + "x".repeat(120),
    note: "PRIVATE_NOTE",
  });
  const repeat = session({
    id: "occurrence-repeat", officialUrl: null,
    start: "2027-03-15T10:00:00-07:00", end: "2027-03-15T11:00:00-07:00",
  });
  const metadata = { ...LEGACY_EVENT, id: "builders-2027", name: "Builders 2027" };
  const output = calendarExport([repeat, direct, direct], new Date("2026-12-04T18:00:00Z"), "My guide", metadata);
  for (const line of output.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75);
  assert.doesNotMatch(output, /PRIVATE_NOTE|\r\nATTENDEE:|\r\nORGANIZER:|METHOD:REQUEST/);
  const parsed = new ICAL.Component(ICAL.parse(output));
  const components = parsed.getAllSubcomponents("vevent");
  assert.equal(components.length, 2);
  const first = new ICAL.Event(components[0]);
  assert.equal(first.uid, "builders-2027:occurrence-1@ms-events-guide");
  assert.equal(first.startDate.toJSDate().toISOString(), "2027-03-14T09:30:00.000Z");
  assert.equal(first.endDate.toJSDate().toISOString(), "2027-03-14T10:30:00.000Z");
  assert.equal(first.summary, `${direct.code}: ${direct.title}`);
  assert.ok(first.description.startsWith(direct.description.replace(/\r\n/g, "\n")));
  assert.equal(components[0].getFirstPropertyValue("url"), direct.officialUrl);
  assert.equal(components[1].getFirstPropertyValue("url"), metadata.catalogUrl);
  assert.match(new ICAL.Event(components[1]).description, /Official catalog fallback:/);
  assert.equal(new ICAL.Event(components[1]).startDate.toJSDate().toISOString(), "2027-03-15T17:00:00.000Z");
  assert.equal(new ICAL.Event(components[1]).uid, "builders-2027:occurrence-repeat@ms-events-guide");
  for (const component of components) {
    assert.equal(component.getAllSubcomponents("valarm").length, 1);
    const alarm = component.getFirstSubcomponent("valarm");
    assert.equal(alarm.getFirstPropertyValue("action"), "DISPLAY");
    assert.equal(alarm.getFirstPropertyValue("trigger").toSeconds(), -900);
    assert.match(new ICAL.Event(component).description, /client settings may override/);
  }
  const legacyUID = new ICAL.Component(ICAL.parse(calendarExport([direct])))
    .getFirstSubcomponent("vevent").getFirstPropertyValue("uid");
  assert.equal(legacyUID, "occurrence-1@ignite-field-guide");
});

test("calendar eligibility excludes canceled and explicit unscheduled occurrences even with retained times", () => {
  const canceled = session({ id: "canceled", status: "canceled" });
  const unscheduled = session({ id: "unscheduled", status: "unscheduled" });
  const unknownTime = session({ id: "unknown", status: "unknown", start: "", end: "", duration: 0 });
  const invalidTime = session({ id: "invalid", start: "not a date" });
  const inverted = session({ id: "inverted", end: session().start });
  const unknownStatusWithTime = session({ id: "unknown-status", status: "unknown" });
  assert.equal(isScheduled(canceled), true);
  assert.deepEqual(calendarSessions([canceled, unscheduled, unknownTime, invalidTime, inverted]), []);
  assert.deepEqual(calendarSessions([unknownStatusWithTime]), [unknownStatusWithTime]);
  const parsed = new ICAL.Component(ICAL.parse(calendarExport([canceled, unscheduled, unknownTime, invalidTime])));
  assert.equal(parsed.getAllSubcomponents("vevent").length, 0);
  assert.throws(() => calendarExport([session({ officialUrl: "https://example.com/\nATTENDEE:bad" })]));
});

function documentDouble() {
  class Element {
    constructor(tagName) {
      this.tagName = tagName;
      this.children = [];
      this.attributes = {};
      this.dataset = {};
      this.classList = { add() {} };
    }
    set textContent(value) { this.children = [String(value)]; }
    get textContent() { return this.children.map((child) => typeof child === "string" ? child : child.textContent).join(""); }
    set innerHTML(_) { throw new Error("Untrusted markup must not reach an HTML sink."); }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener() {}
    querySelector() { return null; }
  }
  const ids = new Map();
  return {
    getElementById(id) {
      if (!ids.has(id)) ids.set(id, new Element("div"));
      return ids.get(id);
    },
    createElement: (tag) => new Element(tag),
    createElementNS: (_, tag) => new Element(tag),
    createTextNode: (text) => String(text),
    activeElement: null,
  };
}

async function dialogHarness(instances, snapshot = false) {
  const source = await readFile(new URL("../assets/js/app.js", import.meta.url), "utf8");
  const definitions = source.replace(/^import\s[\s\S]*?from\s+"\.\/[^"]+";\n/gm, "")
    .split('$("theme-toggle").addEventListener')[0];
  const document = documentDouble();
  const data = createCatalog(payload(instances));
  const functions = {
    document, location: { search: "" }, LEGACY_EVENT, LEGACY_EVENT_ID: LEGACY_EVENT.id,
    eventStorageKeys: () => ({}), readFilters: () => ({}),
    isScheduled, calendarSessions, dateKey, preferredInstance,
    audienceRecommendations: () => [], GUIDE_LIMITS: { title: 100 },
  };
  const harness = new Function(...Object.keys(functions), `${definitions}
    return {
      render(data, snapshot) {
        catalog = data;
        const item = data.sessions[0];
        dialogContext = { session: item, snapshot, matchingIds: new Set(item.instances.map(row => row.id)) };
        renderDialog();
        return document.getElementById("dialog-content");
      },
      calendarActions,
    };
  `)(...Object.values(functions));
  return { content: harness.render(data, snapshot), document, harness };
}

function elements(root) {
  return [root, ...root.children.filter((child) => typeof child !== "string").flatMap(elements)];
}

test("enriched brief renders explicit facts, safe direct/evidence links, dates and canceled exclusions", async () => {
  const maliciousText = '<img src=x onerror="alert(1)">';
  const item = enriched({
    status: "canceled", title: maliciousText, description: "<script>not executable</script>",
    attendance: {
      onsite: { value: false, evidence: evidence({ excerpt: maliciousText }) },
      liveOnline: unknown(), recording: known(true),
    },
  });
  const { content, harness } = await dialogHarness([item]);
  assert.ok(content.textContent.includes(maliciousText));
  assert.ok(content.textContent.includes("<script>not executable</script>"));
  for (const text of ["Schedule: Canceled", "Onsite: No", "Live online: Unknown", "Recording: Yes",
    "Event time:", "Local time:", "Calendar unavailable: session canceled"]) {
    assert.ok(content.textContent.includes(text), text);
  }
  assert.doesNotMatch(content.textContent, /Schedule: Unscheduled/);
  const tree = elements(content);
  assert.ok(tree.some((element) => element.tagName === "strong" && /Mar 14/.test(element.textContent)));
  assert.equal(tree.some((element) => ["img", "script"].includes(element.tagName)), false);
  const direct = tree.find((element) => element.tagName === "a" && element.textContent === "Open official session");
  assert.equal(direct.href, item.officialUrl);
  for (const link of tree.filter((element) => element.tagName === "a")) {
    assert.equal(link.target, "_blank");
    assert.equal(link.rel, "noopener noreferrer");
  }
  assert.ok(tree.find((element) => element.dataset.saveInstance === item.id).disabled);
  assert.ok(tree.find((element) => element.dataset.focusKey === "dialog-add-guide").disabled);
  assert.match(harness.calendarActions(session({ status: "unscheduled" })).textContent, /session unscheduled/);
});

test("enriched snapshot brief uses its exact frozen link and unknowns, or an accurately labeled catalog fallback", async () => {
  const original = enriched({ officialUrl: "https://example.microsoft.com/original?exact=1&source=snapshot" });
  const decoded = await decodeGuide(await encodeGuide(guide(snapshotSession(original))));
  const { content } = await dialogHarness([decoded.steps[0].session], true);
  const direct = elements(content).find((element) => element.tagName === "a" && element.textContent === "Open official session");
  assert.equal(direct.href, original.officialUrl);
  const fallback = (await dialogHarness([session({ officialUrl: null })])).content;
  assert.ok(fallback.textContent.includes("Live online: Unknown"));
  const link = elements(fallback).find((element) => element.tagName === "a" && /session link unavailable/.test(element.textContent));
  assert.equal(link.href, LEGACY_EVENT.catalogUrl);
  assert.match(link.textContent, /official catalog/);
});

test("legacy brief retains its attendance wording and official catalog action without inferred facts", async () => {
  const legacy = session({ viewing: ["Will be recorded"] });
  for (const key of ["officialUrl", "status", "attendance"]) delete legacy[key];
  const { content } = await dialogHarness([legacy]);
  assert.match(content.textContent, /Will be recorded/);
  assert.match(content.textContent, /Open official Microsoft Ignite 2026 catalog/);
  assert.doesNotMatch(content.textContent, /Schedule:|Live online:|Onsite:|Official session link unavailable/);
});

test("browser modules import without Node or Ajv dependencies", async () => {
  const seen = new Set();
  async function visit(url) {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    const source = await readFile(url, "utf8");
    for (const [, specifier] of source.matchAll(/(?:from\s*|import\s*)["']([^"']+)["']/g)) {
      assert.ok(specifier.startsWith("./"), `Browser dependency must be local: ${specifier}`);
      await visit(new URL(specifier, url));
    }
  }
  for (const file of ["session-facts", "catalog", "guides"]) {
    const url = new URL(`../assets/js/${file}.js`, import.meta.url);
    await visit(url);
    assert.ok(await import(url.href));
  }
});
