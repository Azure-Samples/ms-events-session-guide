// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

const TIMESTAMP = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|[+-](\d{2}):(\d{2}))$/;
const FACT_FIELDS = ["officialUrl", "status", "attendance"];

function object(value, keys, label) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
      Object.keys(value).length !== keys.length || keys.some((key) => !Object.hasOwn(value, key))) {
    throw new Error(`${label} must contain exactly the required fields.`);
  }
}

export function validateTimestamp(value, label, { empty = false, source = false } = {}) {
  if (typeof value !== "string") throw new Error(`${label} must be text.`);
  if (value.length > 40) throw new Error(`${label} must be at most 40 characters.`);
  if (empty && value === "") return value;
  const parts = TIMESTAMP.exec(value);
  if (!parts) throw new Error(`${label} must be an ISO date and time with a time zone.`);
  const [year, month, day, hour, minute, second, offsetHour, offsetMinute] =
    parts.slice(1).map((part) => Number(part ?? 0));
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < (source ? 1000 : 1) || month < 1 || month > 12 || day < 1 || day > days[month - 1] ||
      hour > 23 || minute > 59 || second > 59 || offsetHour > 23 || offsetMinute > 59 ||
      !Number.isFinite(Date.parse(value))) {
    throw new Error(`${label} contains an invalid date or time.`);
  }
  return value;
}

export function validateOfficialURL(value) {
  if (typeof value !== "string" || value.length > 4096 || !value.startsWith("https://") ||
      /[\s\x00-\x20\x7f-\x9f\\<>"`]/u.test(value) || /%(?:0[0-9a-f]|1[0-9a-f]|7f)/i.test(value)) {
    throw new Error("Official links must be bounded absolute HTTPS URLs without credentials or controls.");
  }
  let url;
  try { url = new URL(value); } catch { throw new Error("Official links must be absolute HTTPS URLs."); }
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password) {
    throw new Error("Official links must be absolute HTTPS URLs without credentials.");
  }
  return value;
}

function evidence(value) {
  object(value, ["url", "observedAt", "excerpt"], "Attendance evidence");
  if (typeof value.excerpt !== "string" || !value.excerpt.trim() || value.excerpt.length > 2000) {
    throw new Error("Attendance evidence excerpt must be nonempty text of at most 2000 characters.");
  }
  return Object.freeze({
    url: validateOfficialURL(value.url),
    observedAt: validateTimestamp(value.observedAt, "Evidence observation", { source: true }),
    excerpt: value.excerpt,
  });
}

function fact(value) {
  object(value, ["value", "evidence"], "An attendance fact");
  if (![true, false, null].includes(value.value) ||
      (value.value === null ? value.evidence !== null : value.evidence === null)) {
    throw new Error("Attendance booleans require evidence; unknown facts require null evidence.");
  }
  return Object.freeze({ value: value.value, evidence: value.value === null ? null : evidence(value.evidence) });
}

export function validateSessionFacts(instance) {
  if (!FACT_FIELDS.some((key) => Object.hasOwn(instance, key))) return {};
  if (!FACT_FIELDS.every((key) => Object.hasOwn(instance, key)) ||
      !["scheduled", "unscheduled", "canceled", "unknown"].includes(instance.status)) {
    throw new Error("Enriched sessions require an official URL, schedule status, and attendance facts.");
  }
  const start = validateTimestamp(instance.start, "Session start", { empty: true, source: true });
  const end = validateTimestamp(instance.end, "Session end", { empty: true, source: true });
  if (!Number.isInteger(instance.duration) || instance.duration < 0 || instance.duration > 1440 ||
      Boolean(start) !== Boolean(end) ||
      (start && (Date.parse(end) <= Date.parse(start) ||
        (Date.parse(end) - Date.parse(start)) / 60000 !== instance.duration)) ||
      (instance.status === "scheduled" && !start) || (instance.status === "unscheduled" && start)) {
    throw new Error("Session schedule status, times, and duration must be consistent.");
  }
  object(instance.attendance, ["onsite", "liveOnline", "recording"], "Session attendance");
  return Object.freeze({
    officialUrl: instance.officialUrl === null ? null : validateOfficialURL(instance.officialUrl),
    status: instance.status,
    attendance: Object.freeze({
      onsite: fact(instance.attendance.onsite),
      liveOnline: fact(instance.attendance.liveOnline),
      recording: fact(instance.attendance.recording),
    }),
  });
}

export function validateProvenance(value) {
  object(value, ["sourceUrl", "retrievedAt", "sourceUpdatedAt", "adapter", "rawHash"], "Catalog provenance");
  object(value.adapter, ["id", "version"], "Source adapter");
  if (typeof value.adapter.id !== "string" || value.adapter.id.length > 80 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.adapter.id) ||
      typeof value.adapter.version !== "string" || value.adapter.version.length > 80 ||
      !/^[0-9]+\.[0-9]+\.[0-9]+$/.test(value.adapter.version) ||
      typeof value.rawHash !== "string" || !/^[a-f0-9]{64}$/.test(value.rawHash)) {
    throw new Error("Catalog provenance must identify a valid adapter version and source hash.");
  }
  return Object.freeze({
    sourceUrl: validateOfficialURL(value.sourceUrl),
    retrievedAt: validateTimestamp(value.retrievedAt, "Source retrieval", { source: true }),
    sourceUpdatedAt: value.sourceUpdatedAt === null ? null :
      validateTimestamp(value.sourceUpdatedAt, "Source update", { source: true }),
    adapter: Object.freeze({ id: value.adapter.id, version: value.adapter.version }),
    rawHash: value.rawHash,
  });
}
