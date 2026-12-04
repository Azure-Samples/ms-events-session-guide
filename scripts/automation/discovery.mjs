// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { createHash } from "node:crypto";
import { parse } from "parse5";
import { validateContract } from "./contracts.mjs";
import { createSourceClient, SourceAccessError, validateSourceUrl } from "./network.mjs";
import { eventLocalDate } from "../../assets/js/events.js";

const hash = (value) => createHash("sha256").update(value).digest("hex");
const segmentTerms = {
  startup: ["startup", "product", "developer", "software", "application", "build", "cost"],
  "digital-native": ["architecture", "platform", "developer", "software", "reliability", "scale", "data", "security"],
};

function eventNodes(html) {
  const tree = parse(html);
  const pending = [tree];
  const documents = [];
  let visited = 0;
  while (pending.length) {
    if (++visited > 100000) throw new Error("Discovery HTML node limit exceeded.");
    const node = pending.pop();
    if (node.tagName === "script" && node.attrs.some((a) =>
      a.name === "type" && a.value.trim().toLowerCase() === "application/ld+json")) {
      try {
        documents.push(JSON.parse(node.childNodes.map((child) => child.value ?? "").join("")));
      } catch (cause) {
        throw new Error("Discovery source contains invalid JSON-LD.", { cause });
      }
    }
    pending.push(...(node.childNodes ?? []));
  }
  if (!documents.length) throw new Error("No supported JSON-LD event data; source adapter needs qualification.");
  const events = [];
  const queue = [...documents];
  let count = 0;
  while (queue.length) {
    if (++count > 20000) throw new Error("Discovery JSON-LD node limit exceeded.");
    const node = queue.pop();
    if (Array.isArray(node)) queue.push(...node);
    else if (node && typeof node === "object") {
      if (Array.isArray(node["@graph"])) queue.push(...node["@graph"]);
      const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
      if (types.some((type) => ["Event", "BusinessEvent", "EducationEvent", "ConferenceEvent"].includes(type))) events.push(node);
    }
  }
  if (!events.length) throw new Error("JSON-LD contains no supported events; do not replace candidate state.");
  return events;
}

function candidateFacts(candidate) {
  const { id, name, officialUrl, startDate, endDate, timeZone, relevance } = candidate;
  return JSON.stringify({ id, name, officialUrl, startDate, endDate, timeZone, relevance, sourceStatus: candidate.sourceStatus ?? "unknown" });
}

function candidateFromEvent(event, page, source) {
  if (typeof event.name !== "string" || typeof event.url !== "string" ||
      (event["@id"] !== undefined && typeof event["@id"] !== "string")) {
    throw new Error("Discovery event needs a text name, official URL and stable source identity.");
  }
  const officialUrl = validateSourceUrl(new URL(event.url, page.url).href, source).href;
  const identity = validateSourceUrl(new URL(event["@id"] ?? event.url, page.url).href, source).href;
  const text = `${event.name} ${typeof event.description === "string" ? event.description : ""}`.toLowerCase();
  const matches = Object.fromEntries(Object.entries(segmentTerms).map(([segment, terms]) =>
    [segment, terms.filter((term) => new RegExp(`\\b${term}\\b`, "i").test(text))]));
  if (!Object.values(matches).some((terms) => terms.length)) return null;
  const date = (value) => {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)) {
      throw new Error("Discovery event dates must be explicit ISO dates or timestamps.");
    }
    if (value.length > 10) {
      validateContract("timestamp", value);
      if (event.eventSchedule?.scheduleTimezone) return eventLocalDate(new Date(value), event.eventSchedule.scheduleTimezone);
    }
    return value.slice(0, 10);
  };
  const candidate = {
    schemaVersion: 1, id: `event-${hash(identity).slice(0, 24)}`, name: event.name,
    officialUrl, startDate: date(event.startDate), endDate: date(event.endDate),
    timeZone: event.eventSchedule?.scheduleTimezone ?? null,
    state: "needs-review", decisionReason: "",
    sourceStatus: ({
      EventScheduled: "scheduled", EventCancelled: "canceled", EventPostponed: "postponed", EventRescheduled: "rescheduled",
    })[typeof event.eventStatus === "string" ? event.eventStatus.replace(/^https?:\/\/schema\.org\//, "") : ""] ?? "unknown",
    provenance: {
      sourceUrl: page.url, retrievedAt: page.retrievedAt, sourceUpdatedAt: null,
      adapter: { id: source.id, version: source.version }, rawHash: page.rawHash,
    },
    relevance: Object.fromEntries(Object.entries(matches).map(([segment, terms]) => [segment,
      terms.length ? `Triage matches: ${terms.join(", ")}. Segment fit requires human review.` :
        "Segment fit unverified; human review required."])),
  };
  if (candidate.sourceStatus !== "scheduled" && candidate.sourceStatus !== "unknown") {
    candidate.decisionReason = "Source event status is not scheduled; review before acceptance.";
  }
  return validateContract("candidate", candidate);
}

export async function discoverEvents({ registry, previous = [], now = new Date(), mode = "live", getPage } = {}) {
  if (!registry || registry.schemaVersion !== 1 || !Array.isArray(registry.sources) ||
      registry.sources.length > 50 || Object.keys(registry).some((key) => !["schemaVersion", "sources"].includes(key))) {
    throw new Error("Invalid discovery registry.");
  }
  if (!["live", "offline"].includes(mode) || (mode === "offline" && typeof getPage !== "function")) {
    throw new Error("Offline discovery requires an explicit page provider.");
  }
  if (getPage !== undefined && typeof getPage !== "function") throw new Error("getPage must be a function.");
  if (!Array.isArray(previous) || previous.length > 20000 || !Number.isFinite(now.valueOf())) {
    throw new Error("Invalid previous candidates or reference time.");
  }
  const candidates = new Map();
  for (const candidate of previous) {
    validateContract("candidate", candidate);
    if (candidates.has(candidate.id)) throw new Error("Duplicate previous candidate identity.");
    candidates.set(candidate.id, structuredClone(candidate));
  }
  const sourceIds = new Set();
  for (const entry of registry.sources) {
    validateContract("source", entry.source);
    if (entry.source.capability !== "discovery" || entry.adapter !== "jsonld-events" ||
        Object.keys(entry).some((key) => !["source", "adapter"].includes(key)) || sourceIds.has(entry.source.id)) {
      throw new Error("Invalid or duplicate discovery adapter registration.");
    }
    sourceIds.add(entry.source.id);
  }
  const reports = [];
  const batches = [];
  for (const { source } of registry.sources) {
    try {
      if (mode === "live" && source.accessReview.status !== "approved") {
        throw new SourceAccessError("Source access review is not approved; no requests were made.");
      }
      const client = getPage ? null : createSourceClient(source);
      const page = await (getPage ?? client.get)(source.entryUrl);
      validateSourceUrl(page.url, source);
      if (typeof page.body !== "string" || page.rawHash !== hash(page.body)) throw new Error("Discovery response body/hash mismatch.");
      if (Buffer.byteLength(page.body, "utf8") > source.limits.maxResponseBytes) throw new Error("Discovery page exceeds byte limit.");
      validateContract("provenance", {
        sourceUrl: page.url, retrievedAt: page.retrievedAt, sourceUpdatedAt: null,
        adapter: { id: source.id, version: source.version }, rawHash: page.rawHash,
      });
      const events = eventNodes(page.body);
      const proposals = new Map();
      let irrelevant = 0;
      let past = 0;
      let duplicates = 0;
      for (const event of events) {
        const candidate = candidateFromEvent(event, page, source);
        if (!candidate) { irrelevant++; continue; }
        const today = candidate.timeZone ? eventLocalDate(now, candidate.timeZone) :
          new Date(now.valueOf() - 12 * 60 * 60 * 1000).toISOString().slice(0, 10);
        if (candidate.endDate && candidate.endDate < today) { past++; continue; }
        const other = proposals.get(candidate.id);
        if (other && candidateFacts(other) !== candidateFacts(candidate)) {
          throw new Error("Conflicting event editions share one source identity; explicit edition mapping required.");
        }
        if (other) duplicates++;
        proposals.set(candidate.id, candidate);
      }
      for (const candidate of proposals.values()) {
        const old = candidates.get(candidate.id);
        if (old?.startDate && candidate.startDate && old.startDate.slice(0, 4) !== candidate.startDate.slice(0, 4)) {
          throw new Error("Source identity crosses edition years; explicit edition mapping required.");
        }
      }
      const report = { sourceId: source.id, status: "processed", evaluated: events.length, irrelevant, past, duplicates, added: [], changed: [] };
      reports.push(report);
      batches.push({ sourceId: source.id, report, proposals });
    } catch (error) {
      reports.push({
        sourceId: source.id, status: error instanceof SourceAccessError ? "blocked" : "failed",
        error: error.message,
      });
    }
  }
  const seen = new Map();
  const conflictingSources = new Set();
  for (const batch of batches) {
    for (const candidate of batch.proposals.values()) {
      const others = seen.get(candidate.id) ?? [];
      if (others.some((other) => candidateFacts(other.candidate) !== candidateFacts(candidate))) {
        conflictingSources.add(batch.sourceId);
        for (const other of others) conflictingSources.add(other.sourceId);
      }
      others.push({ candidate, sourceId: batch.sourceId });
      seen.set(candidate.id, others);
    }
  }
  for (const batch of batches) {
    if (conflictingSources.has(batch.sourceId)) {
      batch.report.status = "failed";
      batch.report.error = "Conflicting cross-source event facts; retained prior state pending review.";
      continue;
    }
    for (const candidate of batch.proposals.values()) {
      const old = candidates.get(candidate.id);
      if (!old) batch.report.added.push(candidate.id);
      else if (candidateFacts(old) === candidateFacts(candidate)) continue;
      else {
        batch.report.changed.push(candidate.id);
        if (old.state === "rejected") {
          candidate.state = old.state;
          candidate.decisionReason = old.decisionReason;
        } else candidate.decisionReason = "Source facts changed; candidate acceptance requires renewed review.";
      }
      candidates.set(candidate.id, candidate);
    }
  }
  return {
    schemaVersion: 1, mode, complete: reports.every((report) => report.status === "processed"),
    candidates: [...candidates.values()].sort((a, b) => a.id.localeCompare(b.id)), sources: reports,
  };
}
