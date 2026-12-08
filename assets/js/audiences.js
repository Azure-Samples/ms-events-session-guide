import { isScheduled, preferredInstance } from "./catalog.js";

export function scopeAudience(payload, audienceId, label) {
  if (!audienceId) return payload;
  const audiences = payload.guide.audiences.filter(({ id }) => id === audienceId);
  const paths = payload.guide.paths.filter(({ audience }) => audience === audienceId);
  if (audiences.length !== 1 || !paths.length) throw new Error("This audience has no reviewed guides for this event.");
  return { ...payload, guide: { audiences: label ? [{ ...audiences[0], label }] : audiences, paths } };
}

export function stepInstance(catalog, step) {
  const instances = catalog.byCode.get(step.code)?.instances;
  if (!instances) throw new Error(`Unknown recommended session: ${step.code}.`);
  if (step.occurrenceId === undefined) return preferredInstance(instances);
  const instance = instances.find(({ id }) => id === step.occurrenceId);
  if (!instance) throw new Error(`Invalid recommended occurrence: ${step.occurrenceId}.`);
  return instance;
}

export function recommendedOccurrences(catalog, paths = catalog.paths) {
  const selected = new Map();
  for (const path of paths) {
    for (const step of path.steps) {
      const instances = step.occurrenceId === undefined ?
        catalog.byCode.get(step.code).instances : [stepInstance(catalog, step)];
      for (const instance of instances) {
        if (isScheduled(instance) && !["canceled", "unscheduled", "unknown"].includes(instance.status)) {
          selected.set(instance.id, instance);
        }
      }
    }
  }
  return [...selected.values()];
}

export function recommendationStatus(occurrences, now = Date.now()) {
  const instant = Number(now);
  const eligible = occurrences.filter((instance) => isScheduled(instance) &&
    !["canceled", "unscheduled", "unknown"].includes(instance.status));
  const future = eligible.filter((instance) => Date.parse(instance.end) > instant);
  if (!future.length) return eligible.length ? "ended" : "unknown";
  return future.some((instance) => Date.parse(instance.start) <= instant) ? "ongoing" : "upcoming";
}

export const RECOMMENDATION_LABELS = Object.freeze({
  ended: "Event ended", unknown: "Schedule unknown", ongoing: "In progress", upcoming: "Upcoming",
});

export function audienceEventCount(events, now = Date.now()) {
  return new Set(events.filter(({ occurrences }) =>
    ["upcoming", "ongoing"].includes(recommendationStatus(occurrences, now)),
  ).map(({ eventId }) => eventId)).size;
}

// Bound timers so long gaps cannot overflow setTimeout; resume also rechecks the clock.
export function watchRecommendations(occurrences, render, {
  clock = () => Date.now(), schedule = setTimeout, cancel = clearTimeout,
  page = globalThis, visibility = globalThis.document,
} = {}) {
  let timer;
  const update = () => {
    cancel(timer);
    const now = clock();
    render(now);
    let delay = 60 * 60 * 1000;
    for (const instance of occurrences) {
      for (const value of [instance.start, instance.end]) {
        const remaining = Date.parse(value) - now;
        if (remaining > 0) delay = Math.min(delay, remaining);
      }
    }
    timer = schedule(update, Math.max(1, delay));
  };
  page?.addEventListener("pageshow", update);
  visibility?.addEventListener("visibilitychange", update);
  update();
  return () => {
    cancel(timer);
    page?.removeEventListener("pageshow", update);
    visibility?.removeEventListener("visibilitychange", update);
  };
}
