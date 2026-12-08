// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { artifactHash, validateContract, compareCatalogs } from "./contracts.mjs";
import { validateEvent, validateTimeZone } from "../../assets/js/event-context.js";
import { snapshotSession } from "../../assets/js/guides.js";
import { validateOfficialURL, validateProvenance } from "../../assets/js/session-facts.js";

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv, { mode: "full" });
ajv.addFormat("https-url", (value) => {
  try { validateOfficialURL(value); return true; } catch { return false; }
});
ajv.addFormat("iana-time-zone", (value) => {
  try { validateTimeZone(value); return true; } catch { return false; }
});
ajv.addFormat("bcp47", (value) => {
  // ECMA-402 excludes BCP 47 private-use-only and grandfathered tags.
  if (/^x(?:-[a-z0-9]{1,8})+$/i.test(value) ||
      /^(?:en-GB-oed|i-(?:ami|bnn|default|enochian|hak|klingon|lux|mingo|navajo|pwn|tao|tay|tsu)|sgn-(?:BE-FR|BE-NL|CH-DE)|art-lojban|cel-gaulish|no-bok|no-nyn|zh-(?:guoyu|hakka|min|min-nan|xiang))$/i.test(value)) return true;
  try { return Intl.getCanonicalLocales(value).length === 1; } catch { return false; }
});
for (const path of ["v1/common", "v1/event", "v2/catalog", "v2/audiences"]) {
  ajv.addSchema(JSON.parse(readFileSync(new URL(`../../schemas/automation/${path}.schema.json`, import.meta.url), "utf8")));
}
const eventFields = ["id", "name", "summary", "startDate", "endDate", "timeZone", "officialUrl", "catalogUrl", "registrationUrl"];
const sharedFields = ["code", "title", "description", "speakers", "type", "level", "topics", "delivery", "viewing", "officialUrl"];
const sessionMapping = {
  sessionKey: "id", title: "title", sessionCode: "code", abstract: "description",
  presenters: "speakers", sessionType: "type", proficiency: "level",
  tags: "topics", deliveryModes: "delivery", audienceLabels: "sourceAudiences",
  viewingOptions: "viewing", sessionUrl: "officialUrl", languageTag: "language",
};

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

function validate(kind, value) {
  const check = ajv.getSchema(`urn:ms-events:automation:v2:${kind}`);
  if (!check(value)) throw new Error(`Invalid canonical ${kind}: ${check.errors.slice(0, 8)
    .map((error) => `${error.instancePath || "/"} ${error.message}`).join("; ")}`);
}

function duration(occurrence) {
  return occurrence.start === null ? 0 : (Date.parse(occurrence.end) - Date.parse(occurrence.start)) / 60000;
}

function project(catalog) {
  const sessions = new Map(catalog.sessions.map((session) => [session.id, session]));
  return {
    schemaVersion: 1,
    event: Object.fromEntries(eventFields.map((field) => [field, catalog.event[field]])),
    provenance: structuredClone(catalog.provenance),
    instances: catalog.occurrences.map((occurrence) => {
      const session = sessions.get(occurrence.sessionId);
      return {
        id: occurrence.id, sessionId: session.id, code: session.code ?? session.id,
        title: session.title, description: session.description ?? "", speakers: session.speakers ?? "",
        type: session.type ?? "", level: session.level ?? "", topics: structuredClone(session.topics ?? []),
        delivery: structuredClone(session.delivery ?? []), audiences: structuredClone(session.sourceAudiences ?? []),
        viewing: structuredClone(session.viewing ?? []), start: occurrence.start, end: occurrence.end,
        duration: duration(occurrence), location: occurrence.location ?? "",
        officialUrl: session.officialUrl ?? null, status: occurrence.status,
        attendance: structuredClone(occurrence.attendance),
      };
    }),
  };
}

function validateProjection(catalog) {
  validateContract("catalog", catalog);
  validateProvenance(catalog.provenance);
  const { registrationUrl, ...metadata } = catalog.event;
  validateEvent({ ...metadata, ...(registrationUrl === null ? {} : { registrationUrl }),
    url: `/events/${metadata.id}/`, catalogVersion: "canonical-v2" });
  for (const field of ["officialUrl", "catalogUrl", "registrationUrl"]) {
    if (catalog.event[field] !== null) validateOfficialURL(catalog.event[field]);
  }
  for (const row of catalog.instances) {
    snapshotSession({ ...row, start: row.start ?? "", end: row.end ?? "" });
  }
  return catalog;
}

export function validateCanonicalCatalog(catalog) {
  validate("catalog", catalog);
  validateContract("provenance", catalog.provenance);
  requireCondition(catalog.event.startDate <= catalog.event.endDate, "Event dates must be in chronological order.");
  requireCondition(catalog.event.eventGroupId === catalog.eventGroup?.id,
    "Event group must exactly match event.eventGroupId; neither relationship may be orphaned.");
  if (catalog.eventGroup) validateOfficialURL(catalog.eventGroup.officialUrl);
  const sessions = new Map();
  const codes = new Set();
  for (const session of catalog.sessions) {
    requireCondition(!sessions.has(session.id), `Duplicate session ID: ${session.id}`);
    const code = session.code ?? session.id;
    requireCondition(!codes.has(code), `Session and code identities must have a one-to-one mapping: ${code}`);
    codes.add(code);
    sessions.set(session.id, 0);
  }
  const ids = new Set();
  for (const occurrence of catalog.occurrences) {
    requireCondition(!ids.has(occurrence.id), `Duplicate occurrence ID: ${occurrence.id}`);
    ids.add(occurrence.id);
    requireCondition(sessions.has(occurrence.sessionId), `Orphan occurrence ${occurrence.id}: missing session ${occurrence.sessionId}`);
    sessions.set(occurrence.sessionId, sessions.get(occurrence.sessionId) + 1);
    requireCondition((occurrence.start === null) === (occurrence.end === null), "Occurrence start/end must both be set or null.");
    requireCondition(occurrence.status !== "scheduled" || occurrence.start !== null, "A scheduled occurrence needs start/end.");
    requireCondition(occurrence.status !== "unscheduled" || occurrence.start === null, "An unscheduled occurrence cannot have start/end.");
    if (occurrence.start !== null) {
      const minutes = duration(occurrence);
      requireCondition(Number.isInteger(minutes) && minutes > 0 && minutes <= 1440,
        `Occurrence ${occurrence.id} needs a positive integer-minute duration no greater than 1440.`);
    }
  }
  for (const [id, count] of sessions) requireCondition(count > 0, `Session ${id} is missing an occurrence.`);
  validateProjection(project(catalog));
  return catalog;
}

export function validateAudiences(registry) {
  validate("audiences", registry);
  const ids = new Set();
  const slugs = new Set();
  const reserved = new Set(["events", "api", "data", "js", "css", "agents", "assets"]);
  for (const audience of registry.audiences) {
    requireCondition(!ids.has(audience.id) && !slugs.has(audience.slug), "Duplicate audience ID or slug.");
    requireCondition(audience.id !== "custom", "Audience ID custom is reserved for personal guides.");
    requireCondition(!reserved.has(audience.slug), `Reserved audience route: ${audience.slug}`);
    ids.add(audience.id);
    slugs.add(audience.slug);
  }
  return registry;
}

function hashCatalog(catalog, evidenceOnly) {
  validateCanonicalCatalog(catalog);
  const event = structuredClone(catalog.event);
  if (event.languages) event.languages.sort();
  const sessions = catalog.sessions.map((source) => {
    const session = structuredClone(source);
    for (const field of ["topics", "delivery", "sourceAudiences", "viewing"]) session[field]?.sort();
    return session;
  }).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const occurrences = catalog.occurrences.map((source) => {
    const occurrence = structuredClone(source);
    for (const field of ["start", "end"]) {
      if (evidenceOnly) delete occurrence[field];
      else if (occurrence[field] !== null) occurrence[field] = new Date(occurrence[field]).toISOString();
    }
    if (evidenceOnly) delete occurrence.location;
    for (const fact of Object.values(occurrence.attendance)) {
      if (fact.evidence) delete fact.evidence.observedAt;
    }
    return occurrence;
  }).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return artifactHash({
    schemaVersion: 2, event, ...(catalog.eventGroup ? { eventGroup: catalog.eventGroup } : {}),
    adapter: catalog.provenance.adapter, sourceUrl: catalog.provenance.sourceUrl, sessions, occurrences,
  });
}

export const canonicalContentHash = (catalog) => hashCatalog(catalog, false);
export const canonicalEvidenceHash = (catalog) => hashCatalog(catalog, true);

export function toPublicCatalog(catalog) {
  validateCanonicalCatalog(catalog);
  return validateProjection(project(catalog));
}

export function migrateCatalogV1(catalog) {
  validateContract("catalog", catalog);
  const sessions = new Map();
  const occurrences = [];
  for (const row of catalog.instances) {
    const session = Object.fromEntries(sharedFields.map((field) => [field, structuredClone(row[field])]));
    session.id = row.sessionId;
    session.sourceAudiences = structuredClone(row.audiences);
    const previous = sessions.get(session.id);
    requireCondition(!previous || artifactHash(previous) === artifactHash(session),
      `Inconsistent shared session metadata for ${session.id}; migration cannot discard repeat metadata.`);
    sessions.set(session.id, session);
    occurrences.push(Object.fromEntries(["id", "sessionId", "start", "end", "status", "attendance", "location"]
      .map((field) => [field, structuredClone(row[field])])));
  }
  const migrated = validateCanonicalCatalog({
    schemaVersion: 2, event: structuredClone(catalog.event), provenance: structuredClone(catalog.provenance),
    sessions: [...sessions.values()], occurrences,
  });
  requireCondition(artifactHash(project(migrated)) === artifactHash(catalog),
    "V1 migration cannot discard inconsistent duration or other source facts.");
  return migrated;
}

function exactObject(value, fields, label) {
  requireCondition(value !== null && typeof value === "object" && !Array.isArray(value) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value)), `${label} must be an object.`);
  for (const field of Object.keys(value)) {
    requireCondition(fields.includes(field), `${label} contains unknown field: ${field}`);
  }
}

/**
 * Offline synthetic session-feed-v1 mapping, not a qualified live adapter.
 * Envelope: {format:"session-feed-v1",total:positiveInteger,items:[...]}.
 * Required row fields: sessionKey, occurrenceKey, title, startsAt, endsAt,
 * status, attendance. Optional source names are the keys of sessionMapping,
 * plus room. Session metadata repeated across rows must match exactly.
 */
export function mapSourceCatalog(raw, { event, provenance, eventGroup, previous = null }) {
  exactObject(raw, ["format", "total", "items"], "Raw feed");
  requireCondition(raw.format === "session-feed-v1", "Unsupported raw feed format; expected session-feed-v1.");
  requireCondition(Number.isInteger(raw.total) && raw.total > 0 && raw.total <= 20000 &&
    Array.isArray(raw.items) && raw.items.length === raw.total,
  "Raw feed completeness requires a positive total matching every item (maximum 20000).");
  const sessions = new Map();
  const occurrences = [];
  for (const [index, item] of raw.items.entries()) {
    const label = `Raw item ${index}`;
    exactObject(item, [...Object.keys(sessionMapping), "occurrenceKey", "startsAt", "endsAt", "status", "attendance", "room"], label);
    for (const field of ["sessionKey", "occurrenceKey", "title", "startsAt", "endsAt", "status", "attendance"]) {
      requireCondition(Object.hasOwn(item, field), `${label} requires ${field}.`);
    }
    const session = Object.fromEntries(Object.entries(sessionMapping).filter(([field]) => Object.hasOwn(item, field))
      .map(([source, destination]) => [destination, structuredClone(item[source])]));
    const old = sessions.get(session.id);
    requireCondition(!old || artifactHash(old) === artifactHash(session),
      `Inconsistent repeated source session metadata for ${session.id}.`);
    sessions.set(session.id, session);
    occurrences.push({
      id: item.occurrenceKey, sessionId: item.sessionKey, start: item.startsAt, end: item.endsAt,
      status: item.status, attendance: structuredClone(item.attendance),
      ...(Object.hasOwn(item, "room") ? { location: item.room } : {}),
    });
  }
  const catalog = validateCanonicalCatalog({
    schemaVersion: 2, event: structuredClone(event), provenance: structuredClone(provenance),
    ...(eventGroup === undefined ? {} : { eventGroup: structuredClone(eventGroup) }),
    sessions: [...sessions.values()], occurrences,
  });
  let reconciliation = { added: catalog.occurrences.map((row) => row.id).sort(), changed: [], missing: [],
    canceled: catalog.occurrences.filter((row) => row.status === "canceled").map((row) => row.id).sort() };
  if (previous !== null) {
    const before = previous.schemaVersion === 1 ? migrateCatalogV1(previous) : validateCanonicalCatalog(previous);
    reconciliation = compareCatalogs(toPublicCatalog(before), toPublicCatalog(catalog));
    requireCondition(reconciliation.missing.length === 0,
      `Incomplete replacement: missing published occurrence IDs: ${reconciliation.missing.join(", ")}. Missing is not cancellation.`);
  }
  return { schemaVersion: 2, catalog, catalogHash: canonicalContentHash(catalog),
    evidenceHash: canonicalEvidenceHash(catalog), reconciliation };
}
