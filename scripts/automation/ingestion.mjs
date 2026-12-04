// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { createHash } from "node:crypto";
import {
  validateContract, catalogContentHash, catalogEvidenceHash, compareCatalogs,
} from "./contracts.mjs";
import { createSourceClient, validateSourceUrl } from "./network.mjs";

const pageFields = ["schemaVersion", "eventId", "instances", "total", "next", "sourceUpdatedAt"];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

function parsePage(body, eventId) {
  let page;
  try {
    page = JSON.parse(body);
  } catch (cause) {
    throw new Error("Catalog page is not valid normalized-v1 JSON.", { cause });
  }
  requireCondition(page !== null && typeof page === "object" && !Array.isArray(page),
    "Catalog page must be a normalized-v1 object.");
  requireCondition(Object.hasOwn(page, "total"),
    "Catalog completeness blocked: an explicit total is required; completeness cannot be inferred.");
  requireCondition(pageFields.every((field) => Object.hasOwn(page, field)) &&
    Object.keys(page).every((field) => pageFields.includes(field)),
  "Catalog page must have exactly schemaVersion, eventId, instances, total, next, sourceUpdatedAt.");
  requireCondition(page.schemaVersion === 1, "Unsupported catalog page schemaVersion; expected normalized-v1.");
  requireCondition(page.eventId === eventId, "Catalog page eventId does not match the selected event.");
  requireCondition(Array.isArray(page.instances), "Catalog page instances must be an array.");
  requireCondition(Number.isSafeInteger(page.total) && page.total >= 0 && page.total <= 20000,
    "Catalog page total must be a nonnegative integer within the 20000 occurrence contract limit.");
  requireCondition(page.next === null || (typeof page.next === "string" && page.next.length <= 4096),
    "Catalog page next must be null or a bounded absolute HTTPS URL.");
  return page;
}

/**
 * Ingest the strict normalized-v1 interchange, not an unqualified real-source format.
 * Offline results require an injected getter and never authorize publication.
 */
export async function ingestCatalog({ source, event, previous = null, getPage, mode = "live" }) {
  validateContract("source", source);
  requireCondition(source.capability === "catalog", "Ingestion requires a catalog source capability.");
  validateContract("event", event);
  requireCondition(mode === "live" || mode === "offline", "Ingestion mode must be live or offline.");
  requireCondition(mode !== "live" || source.accessReview.status === "approved",
    "Live catalog access requires an approved source accessReview, including with an injected getter.");
  requireCondition(getPage === undefined || typeof getPage === "function", "getPage must be a function.");
  requireCondition(mode !== "offline" || typeof getPage === "function",
    "Offline ingestion requires an injected getPage; network access is disabled.");
  if (previous !== null) {
    validateContract("catalog", previous);
    requireCondition(previous.event.id === event.id, "Previous catalog event identity does not match the selected event.");
  }
  source = structuredClone(source);
  event = structuredClone(event);
  previous = previous === null ? null : structuredClone(previous);

  if (getPage === undefined) {
    const client = createSourceClient(source);
    getPage = (url) => client.get(url);
  }

  let next = validateSourceUrl(source.entryUrl, source).href;
  const visited = new Set();
  const pageHashes = [];
  const seenHashes = new Set();
  const ids = new Set();
  const instances = [];
  let expectedTotal;
  let sourceUpdatedAt;
  let retrievedAt;
  while (next !== null) {
    requireCondition(pageHashes.length < source.limits.maxPages &&
      pageHashes.length < source.limits.maxRequests,
    "Catalog completeness blocked: source page/request limit exhausted before next:null.");
    requireCondition(!visited.has(next), "Catalog completeness blocked: duplicate or cyclic page URL.");
    visited.add(next);
    const response = await getPage(next);
    requireCondition(response !== null && typeof response === "object", "Catalog getter returned no page response.");
    const finalUrl = validateSourceUrl(response.url, source).href;
    if (finalUrl !== next) {
      requireCondition(!visited.has(finalUrl), "Catalog completeness blocked: duplicate or cyclic redirected page URL.");
      visited.add(finalUrl);
    }
    requireCondition(typeof response.body === "string", "Catalog page body must be a JSON string.");
    requireCondition(Buffer.byteLength(response.body, "utf8") <= source.limits.maxResponseBytes,
      "Catalog page exceeds source maxResponseBytes.");
    requireCondition(typeof response.rawHash === "string" && /^[a-f0-9]{64}$/.test(response.rawHash) &&
      response.rawHash === sha256(response.body), "Catalog page rawHash must match its SHA-256 body hash.");
    requireCondition(!seenHashes.has(response.rawHash), "Catalog completeness blocked: duplicate page body.");
    const page = parsePage(response.body, event.id);
    if (expectedTotal === undefined) {
      expectedTotal = page.total;
      sourceUpdatedAt = page.sourceUpdatedAt;
      requireCondition(page.instances.length > 0, "Catalog completeness blocked: empty initial catalog page.");
    } else {
      requireCondition(page.total === expectedTotal, "Catalog completeness blocked: inconsistent total across pages.");
      requireCondition(page.sourceUpdatedAt === sourceUpdatedAt,
        "Catalog completeness blocked: inconsistent sourceUpdatedAt across pages.");
    }
    next = page.next === null ? null : validateSourceUrl(page.next, source).href;
    // Reuse P1's exact enriched-row and provenance guards; never migrate or drop rows.
    const provenance = validateContract("provenance", {
      sourceUrl: source.entryUrl, retrievedAt: response.retrievedAt, sourceUpdatedAt,
      adapter: { id: source.id, version: source.version }, rawHash: response.rawHash,
    });
    if (page.instances.length) {
      validateContract("catalog", { schemaVersion: 1, event, provenance, instances: page.instances });
    }
    requireCondition(instances.length + page.instances.length <= expectedTotal,
      "Catalog completeness blocked: fetched rows exceed the declared total.");
    for (const instance of page.instances) {
      requireCondition(!ids.has(instance.id), `Catalog completeness blocked: duplicate occurrence ID: ${instance.id}`);
      ids.add(instance.id);
      instances.push(instance);
    }
    pageHashes.push(response.rawHash);
    seenHashes.add(response.rawHash);
    if (retrievedAt === undefined || Date.parse(response.retrievedAt) > Date.parse(retrievedAt)) {
      retrievedAt = response.retrievedAt;
    }
  }
  requireCondition(instances.length === expectedTotal,
    `Catalog completeness blocked: expected total ${expectedTotal}, fetched ${instances.length}; truncated catalog.`);
  const catalog = validateContract("catalog", {
    schemaVersion: 1, event,
    provenance: {
      sourceUrl: source.entryUrl, retrievedAt, sourceUpdatedAt,
      adapter: { id: source.id, version: source.version },
      // A framed ordered list avoids concatenation ambiguity and includes every page.
      rawHash: sha256(JSON.stringify(pageHashes)),
    },
    instances,
  });
  const diff = previous === null ? null : compareCatalogs(previous, catalog);
  requireCondition(diff === null || (diff.missing.length === 0 && instances.length >= previous.instances.length),
    `Catalog reconciliation blocked: missing previously published occurrences (${diff?.missing.join(", ")}); absence is not cancellation.`);
  return {
    schemaVersion: 1, catalog,
    snapshotHash: catalogContentHash(catalog), evidenceHash: catalogEvidenceHash(catalog),
    reconciliation: {
      pages: pageHashes.length, fetched: instances.length, accepted: instances.length,
      rejected: 0, duplicates: 0, expectedTotal,
    },
    diff, mode,
  };
}
