// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isIP } from "node:net";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { validateEventId, validateTimeZone } from "../../assets/js/event-context.js";

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv, { mode: "full" });
ajv.addFormat("https-url", (value) => {
  if (!value.startsWith("https://") || /[\s\x00-\x20\x7f\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
});
ajv.addFormat("iana-time-zone", (value) => {
  try {
    validateTimeZone(value);
    return true;
  } catch {
    return false;
  }
});
ajv.addFormat("source-host", (value) =>
  value === value.toLowerCase() && !isIP(value) && value.includes(".") &&
  !/(^|\.)(localhost|local|internal|test|invalid)$/.test(value) &&
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(value));

const kinds = ["common", "event", "catalog", "candidate", "source", "guides", "approval", "source-qualification"];
for (const kind of kinds) {
  const schema = JSON.parse(readFileSync(new URL(`../../schemas/automation/v1/${kind}.schema.json`, import.meta.url), "utf8"));
  ajv.addSchema(schema);
}
const validators = new Map(kinds.filter((kind) => kind !== "common")
  .map((kind) => [kind, ajv.getSchema(`urn:ms-events:automation:v1:${kind}`)]));
validators.set("provenance", ajv.getSchema("urn:ms-events:automation:v1:common#/$defs/provenance"));
validators.set("timestamp", ajv.getSchema("urn:ms-events:automation:v1:common#/$defs/timestamp"));

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

function checkDates(value) {
  if (value.startDate !== null && value.endDate !== null) {
    requireCondition(value.startDate <= value.endDate, "Event dates must be in chronological order.");
  }
}

function checkInstances(instances) {
  const ids = new Set();
  const codeBySession = new Map();
  const sessionByCode = new Map();
  for (const instance of instances) {
    requireCondition(!ids.has(instance.id), `Duplicate occurrence ID: ${instance.id}`);
    ids.add(instance.id);
    requireCondition(
      (!codeBySession.has(instance.sessionId) || codeBySession.get(instance.sessionId) === instance.code) &&
      (!sessionByCode.has(instance.code) || sessionByCode.get(instance.code) === instance.sessionId),
      "Session and code identities must have a one-to-one mapping.",
    );
    codeBySession.set(instance.sessionId, instance.code);
    sessionByCode.set(instance.code, instance.sessionId);
    const scheduled = instance.start !== null && instance.end !== null;
    requireCondition((instance.start === null) === (instance.end === null), "Occurrence start/end must both be set or null.");
    requireCondition(instance.status !== "scheduled" || scheduled, "A scheduled occurrence needs start/end.");
    requireCondition(instance.status !== "unscheduled" || !scheduled, "An unscheduled occurrence cannot have start/end.");
    if (scheduled) {
      const duration = (Date.parse(instance.end) - Date.parse(instance.start)) / 60000;
      requireCondition(Number.isFinite(duration) && duration > 0 && duration === instance.duration,
        "Occurrence duration must match its chronological start/end instants.");
    }
  }
}

function checkGuides(proposal, catalog) {
  requireCondition(catalog !== undefined, "Guide validation requires the exact catalog snapshot.");
  validateContract("catalog", catalog);
  requireCondition(proposal.eventId === catalog.event.id, "Guide event identity does not match the catalog.");
  requireCondition(proposal.catalogHash === catalogContentHash(catalog), "Guide catalogHash does not match the catalog.");
  requireCondition(proposal.evidenceHash === catalogEvidenceHash(catalog), "Guide evidenceHash does not match the catalog.");
  const sessions = new Set(catalog.instances.map((item) => item.sessionId));
  requireCondition(proposal.coveredSessionIds.length === sessions.size &&
    proposal.coveredSessionIds.every((id) => sessions.has(id)), "Guide coverage must include the complete catalog session pool.");
  const guideIds = new Set();
  const segments = new Set();
  for (const guide of proposal.guides) {
    requireCondition(!guideIds.has(guide.id), "Guide IDs must be unique.");
    guideIds.add(guide.id);
    segments.add(guide.segment);
    const steps = new Set();
    for (const step of guide.steps) {
      requireCondition(sessions.has(step.sessionId), `Guide references missing session: ${step.sessionId}`);
      requireCondition(!steps.has(step.sessionId), "A guide cannot repeat a session.");
      steps.add(step.sessionId);
    }
  }
  requireCondition(segments.has("startup") && segments.has("digital-native"), "Guides must cover both segments.");
}

function checkSourceQualifications(value) {
  const ids = new Set();
  for (const source of value.sources) {
    requireCondition(!ids.has(source.id), "Duplicate source qualification identity.");
    ids.add(source.id);
    for (const host of source.reviewedHosts) {
      requireCondition(value.ownershipRoots.some((root) => host === root || host.endsWith(`.${root}`)),
        "Source hosts must belong to the reviewed Microsoft ownership roots.");
    }
    const urls = [source.entryUrl, source.destinationUrl, ...source.redirects,
      ...source.evidence.map((item) => item.url)].filter((url) => url !== null);
    for (const address of urls) {
      const url = new URL(address);
      requireCondition((!url.port || url.port === "443") && source.reviewedHosts.includes(url.hostname),
        "Source qualification URL must use a reviewed exact HTTPS host/port.");
    }
    const destination = source.redirects.at(-1) ?? source.entryUrl;
    requireCondition(source.destinationUrl === null || source.destinationUrl === destination,
      "Observed redirect chain must agree with the recorded destination.");
  }
}

export function validateContract(kind, value, { catalog } = {}) {
  const validate = validators.get(kind);
  if (!validate) throw new Error(`Unknown contract: ${kind}`);
  if (!validate(value)) {
    const errors = validate.errors.slice(0, 8)
      .map((error) => `${error.instancePath || "/"} ${error.message}`).join("; ");
    throw new Error(`Invalid ${kind} contract: ${errors}`);
  }
  if (kind === "event") checkDates(value);
  if (kind === "catalog") {
    checkDates(value.event);
    checkInstances(value.instances);
  }
  if (kind === "candidate") {
    checkDates(value);
    requireCondition(!["accepted", "rejected"].includes(value.state) || Boolean(value.decisionReason.trim()),
      "Candidate decisionReason is required for accepted/rejected decisions.");
  }
  if (kind === "source") {
    requireCondition(value.allowedHosts.includes(new URL(value.entryUrl).hostname),
      "Source entryUrl must be covered by allowedHosts.");
    requireCondition(value.limits.maxPages <= value.limits.maxRequests, "Source maxPages cannot exceed maxRequests.");
    requireCondition(value.accessReview.status !== "approved" || value.accessReview.reviewedAt !== null,
      "An approved source needs accessReview.reviewedAt.");
  }
  if (kind === "guides") checkGuides(value, catalog);
  if (kind === "source-qualification") checkSourceQualifications(value);
  return value;
}

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function artifactHash(value) {
  const serialized = canonical(value);
  requireCondition(typeof serialized === "string", "Cannot hash an undefined artifact.");
  return createHash("sha256").update(serialized).digest("hex");
}

function semanticInstance(instance, recommendationOnly = false) {
  const result = structuredClone(instance);
  for (const name of ["start", "end"]) {
    if (result[name] !== null) result[name] = new Date(result[name]).toISOString();
  }
  for (const name of ["topics", "delivery", "audiences", "viewing"]) result[name].sort();
  for (const fact of Object.values(result.attendance)) {
    if (fact.evidence) delete fact.evidence.observedAt;
  }
  if (recommendationOnly) {
    for (const name of ["start", "end", "duration", "location"]) delete result[name];
  }
  return result;
}

function hashCatalog(snapshot, recommendationOnly) {
  validateContract("catalog", snapshot);
  const content = {
    schemaVersion: snapshot.schemaVersion,
    event: snapshot.event,
    adapter: snapshot.provenance.adapter,
    sourceUrl: snapshot.provenance.sourceUrl,
    instances: snapshot.instances.map((item) => semanticInstance(item, recommendationOnly))
      .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  };
  return artifactHash(content);
}

export const catalogContentHash = (snapshot) => hashCatalog(snapshot, false);
export const catalogEvidenceHash = (snapshot) => hashCatalog(snapshot, true);

export function eventScopedKey(eventId, id) {
  validateEventId(eventId);
  requireCondition(typeof id === "string" && /^[^\s\x00-\x1f\x7f]{1,256}$/.test(id),
    "An identity must be nonempty bounded text without whitespace.");
  return JSON.stringify([eventId, id]);
}

export function compareCatalogs(previous, next) {
  validateContract("catalog", previous);
  validateContract("catalog", next);
  requireCondition(previous.event.id === next.event.id, "Cannot change event identity.");
  const before = new Map(previous.instances.map((item) => [item.id, item]));
  const after = new Map(next.instances.map((item) => [item.id, item]));
  const previousCodes = new Map(previous.instances.map((item) => [item.sessionId, item.code]));
  const previousSessions = new Map(previous.instances.map((item) => [item.code, item.sessionId]));
  const diff = { added: [], changed: [], missing: [], canceled: [] };
  for (const item of next.instances) {
    const old = before.get(item.id);
    requireCondition((!old || old.sessionId === item.sessionId) &&
      (!previousCodes.has(item.sessionId) || previousCodes.get(item.sessionId) === item.code) &&
      (!previousSessions.has(item.code) || previousSessions.get(item.code) === item.sessionId),
      "Cannot reassign published session/code/occurrence identity.");
    if (!old) diff.added.push(item.id);
    else if (canonical(semanticInstance(old)) !== canonical(semanticInstance(item))) diff.changed.push(item.id);
    if (item.status === "canceled" && old?.status !== "canceled") diff.canceled.push(item.id);
  }
  for (const id of before.keys()) if (!after.has(id)) diff.missing.push(id);
  for (const values of Object.values(diff)) values.sort();
  return diff;
}

export function migrateLegacyCatalog(legacy, event, provenance) {
  requireCondition(legacy && !Array.isArray(legacy) && Array.isArray(legacy.instances),
    "Legacy normalized catalog must contain instances.");
  requireCondition(Object.keys(legacy).every((key) => ["updated", "instances"].includes(key)),
    "Legacy migration accepts only an unversioned normalized source catalog.");
  requireCondition(legacy.updated === undefined || typeof legacy.updated === "string",
    "Legacy updated must be text when supplied.");
  const unknown = () => ({ value: null, evidence: null });
  for (const item of legacy.instances) {
    requireCondition(item && typeof item === "object" && !Array.isArray(item),
      "Legacy instances must be objects.");
    requireCondition(!["attendance", "officialUrl", "status"].some((key) => Object.hasOwn(item, key)),
      "Legacy migration must not downgrade an enriched occurrence.");
  }
  const snapshot = {
    schemaVersion: 1, event: structuredClone(event),
    provenance: { ...structuredClone(provenance), sourceUpdatedAt: legacy.updated || null },
    instances: legacy.instances.map((item) => ({
      ...structuredClone(item), audiences: item.audiences === undefined ? [] : item.audiences,
      start: item.start === "" ? null : item.start,
      end: item.end === "" ? null : item.end,
      officialUrl: null,
      status: item.start && item.end ? "scheduled" : "unscheduled",
      attendance: { onsite: unknown(), liveOnline: unknown(), recording: unknown() },
    })),
  };
  return validateContract("catalog", snapshot);
}
