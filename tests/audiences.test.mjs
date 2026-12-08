import test from "node:test";
import assert from "node:assert/strict";
import { createCatalog, calendarSessions, calendarExport, readViewState } from "../assets/js/catalog.js";
import {
  scopeAudience, stepInstance, recommendedOccurrences, recommendationStatus, watchRecommendations,
  audienceEventCount,
} from "../assets/js/audiences.js";
import { eventStorageKeys } from "../assets/js/event-state.js";

const occurrence = (overrides = {}) => ({
  id: "Occ", sessionId: "session-a", code: "A", title: "A session", description: "",
  speakers: "", type: "", level: "", topics: [], delivery: [], audiences: [], viewing: [],
  start: "2030-01-02T10:00:00Z", end: "2030-01-02T11:00:00Z", duration: 60, location: "",
  ...(overrides.status ? {
    officialUrl: null,
    attendance: Object.fromEntries(["onsite", "liveOnline", "recording"].map((key) => [key, { value: null, evidence: null }])),
  } : {}),
  ...overrides,
});
const path = (overrides = {}) => ({
  id: "launch", audience: "startup", name: "Launch", steps: [{ code: "A" }], ...overrides,
});
function payload(instances = [occurrence()], paths = [path()]) {
  return {
    instances, guide: {
      audiences: [{ id: "startup", label: "Startups" }, { id: "research", label: "Researchers" }],
      paths,
    },
  };
}
const now = (time) => Date.parse(`2030-01-02T${time}:00Z`);

test("UX-004: scoping exposes only one configured audience without copying canonical occurrences", () => {
  const input = payload(undefined, [path(), path({ id: "research-path", audience: "research" })]);
  const scoped = scopeAudience(input, "research");
  assert.equal(scoped.instances, input.instances);
  assert.deepEqual(scoped.guide.audiences, [{ id: "research", label: "Researchers" }]);
  assert.deepEqual(scoped.guide.paths.map(({ id }) => id), ["research-path"]);
  const model = createCatalog(scoped);
  assert.deepEqual(model.byCode.get("A").recommendations.map(({ path }) => path.id), ["research-path"]);
  assert.equal(readViewState("?audience=startup&route=launch", model.paths, {
    eventTimeZone: "UTC", audiences: model.audiences,
  }).activePath, "research-path");
  assert.equal(scopeAudience(input, undefined), input);
  assert.throws(() => scopeAudience(input, "missing"), /no reviewed guides/);
  assert.deepEqual(eventStorageKeys(model.event.id), eventStorageKeys(createCatalog(input).event.id));
});

test("CAL-001/UX-004: pinned guide display, draft/default and calendar honor the exact occurrence", () => {
  const input = payload([
    occurrence({ id: "canceled", status: "canceled" }), occurrence(),
    occurrence({ id: "occ", start: "2030-01-02T12:00:00Z", end: "2030-01-02T13:00:00Z" }),
  ], [path({ steps: [{ code: "A", occurrenceId: "occ" }] })]);
  const model = createCatalog(input);
  const selected = stepInstance(model, model.paths[0].steps[0]);
  assert.equal(selected.id, "occ");
  assert.equal(stepInstance(model, { code: "A" }).id, "Occ", "legacy default skips canceled earlier rows");
  assert.deepEqual(calendarSessions([selected]).map(({ id }) => id), ["occ"]);
  const calendar = calendarExport([selected], new Date("2030-01-01T00:00:00Z"), "Pinned", model.event);
  assert.match(calendar, /DTSTART:20300102T120000Z/);
  assert.match(calendar, /UID:occ@ignite-field-guide/);
  assert.doesNotMatch(calendar, /DTSTART:20300102T100000Z/);
  for (const occurrenceId of ["missing", "", 4, null]) {
    assert.throws(() => createCatalog(payload(input.instances, [path({ steps: [{ code: "A", occurrenceId }] })])), /invalid occurrence/);
  }
  const other = occurrence({ id: "other", code: "B", sessionId: "session-b" });
  assert.throws(() => createCatalog(payload([...input.instances, other],
    [path({ steps: [{ code: "A", occurrenceId: "other" }] })])), /invalid occurrence/);
});

test("UX-005: only recommended eligible occurrences age a listing, including viable legacy repeats", () => {
  const input = payload([
    occurrence(), occurrence({ id: "repeat", start: "2030-01-02T12:00:00Z", end: "2030-01-02T13:00:00Z" }),
    occurrence({ id: "canceled", status: "canceled", end: "2030-01-02T17:00:00Z", duration: 420 }),
    occurrence({ id: "unknown", status: "unknown" }),
    occurrence({ id: "unscheduled", status: "unscheduled", start: "", end: "", duration: 0 }),
    occurrence({ id: "unselected", sessionId: "other", code: "B", end: "2030-01-02T19:00:00Z", duration: 540 }),
  ]);
  const model = createCatalog(input);
  const selected = recommendedOccurrences(model);
  assert.deepEqual(selected.map(({ id }) => id), ["Occ", "repeat"]);
  for (const [time, expected] of [
    ["09:59", "upcoming"], ["10:00", "ongoing"], ["11:00", "upcoming"],
    ["12:59", "ongoing"], ["13:00", "ended"], ["19:00", "ended"],
  ]) assert.equal(recommendationStatus(selected, now(time)), expected, time);
  assert.equal(recommendationStatus([], now("10:00")), "unknown");
  assert.equal(recommendationStatus(input.instances.filter(({ status }) => status), now("10:00")), "unknown");
  const pinned = recommendedOccurrences(model, [path({ steps: [{ code: "A", occurrenceId: "Occ" }] })]);
  assert.equal(recommendationStatus(pinned, now("11:00")), "ended", "unselected repeat cannot extend an explicit pin");
  const canceledPin = recommendedOccurrences(model, [path({ steps: [{ code: "A", occurrenceId: "canceled" }] })]);
  assert.deepEqual(canceledPin, []);
});

test("UX-005: open pages refresh at exact boundaries, bounded long waits, and tab/page resume", () => {
  let time = now("09:59");
  let pending;
  const statuses = [];
  const page = new EventTarget();
  const visibility = new EventTarget();
  const stop = watchRecommendations([occurrence()], (instant) => statuses.push(
    recommendationStatus([occurrence()], instant),
  ), {
    clock: () => time, page, visibility,
    schedule: (callback, delay) => { pending = { callback, delay }; return 1; },
    cancel: () => { pending = undefined; },
  });

  test("UX-004/005: homepage availability counts events, not guides, sessions or repeats", () => {
    const events = [
      [occurrence(), occurrence({ id: "repeat", start: "2030-01-02T12:00:00Z", end: "2030-01-02T13:00:00Z" })],
      [occurrence({ id: "other-event" })],
      [occurrence({ status: "canceled" })],
      [occurrence({ status: "unknown" })],
      [],
    ].map((occurrences, index) => ({ eventId: `event-${index}`, occurrences }));
    assert.equal(audienceEventCount(events, now("09:00")), 2);
    assert.equal(audienceEventCount([...events, events[0]], now("09:00")), 2);
    assert.equal(audienceEventCount(events, now("10:30")), 2);
    assert.equal(audienceEventCount(events, now("11:00")), 1);
    assert.equal(audienceEventCount(events, now("13:00")), 0);
    assert.equal(audienceEventCount([], now("10:00")), 0);
  });
  assert.deepEqual(statuses, ["upcoming"]);
  assert.equal(pending.delay, 60_000);
  time = now("10:00"); pending.callback();
  assert.equal(statuses.at(-1), "ongoing");
  assert.equal(pending.delay, 3_600_000);
  time = now("11:00"); pending.callback();
  assert.equal(statuses.at(-1), "ended");
  time = now("09:00"); page.dispatchEvent(new Event("pageshow"));
  assert.equal(statuses.at(-1), "upcoming", "back/forward cache or clock rollback can restore future entries");
  time = now("15:00"); visibility.dispatchEvent(new Event("visibilitychange"));
  assert.equal(statuses.at(-1), "ended");
  assert.equal(pending.delay, 3_600_000);
  stop();
  assert.equal(pending, undefined);
  const count = statuses.length;
  page.dispatchEvent(new Event("pageshow"));
  visibility.dispatchEvent(new Event("visibilitychange"));
  assert.equal(statuses.length, count);
});
