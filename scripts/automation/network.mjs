// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { lookup as dnsLookup } from "node:dns/promises";
import { request } from "node:https";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import ipaddr from "ipaddr.js";
import robotsParser from "robots-parser";
import { validateContract } from "./contracts.mjs";

const userAgent = "MsEventsSessionGuide/1.0";
const redirects = new Set([301, 302, 303, 307, 308]);

export class SourceAccessError extends Error {
  constructor(message) {
    super(message);
    this.name = "SourceAccessError";
  }
}

export function isPublicAddress(address) {
  if (typeof address !== "string" || address.includes("%") || !ipaddr.isValid(address)) return false;
  let parsed = ipaddr.parse(address);
  if (parsed.kind() === "ipv6" && parsed.isIPv4MappedAddress()) parsed = parsed.toIPv4Address();
  return parsed.range() === "unicast";
}

export function validateSourceUrl(value, source) {
  if (typeof value !== "string" || !value.startsWith("https://") || /[\s\\\x00-\x20\x7f]/.test(value)) {
    throw new SourceAccessError("Source URL must be an absolute HTTPS URL.");
  }
  const url = new URL(value);
  if (url.username || url.password || (url.port && url.port !== "443") ||
      !source.allowedHosts.includes(url.hostname)) {
    throw new SourceAccessError("Source URL is outside the reviewed HTTPS host/port allowlist.");
  }
  url.hash = "";
  return url;
}

function httpsTransport(url, { addresses, signal, maxBytes }) {
  return new Promise((resolve, reject) => {
    const req = request(url, {
      method: "GET", signal, agent: false,
      headers: { "User-Agent": userAgent, "Accept-Encoding": "identity" },
      // Bind the connection to validated answers; never perform a second DNS lookup.
      lookup: (_host, options, callback) => {
        if (options?.all) callback(null, addresses);
        else callback(null, addresses[0].address, addresses[0].family);
      },
    }, (response) => {
      const chunks = [];
      let bytes = 0;
      response.on("error", reject);
      response.on("data", (chunk) => {
        bytes += chunk.length;
        if (bytes > maxBytes) {
          req.destroy(new SourceAccessError("Source response exceeds the byte limit."));
        } else chunks.push(chunk);
      });
      response.on("end", () => resolve({
        status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks),
      }));
    });
    req.on("error", reject);
    req.end();
  });
}

export function createSourceClient(source, {
  lookup = dnsLookup, transport = httpsTransport, pause = sleep,
  now = () => new Date(), minIntervalMs = 1000,
} = {}) {
  validateContract("source", source);
  source = structuredClone(source);
  if (source.accessReview.status !== "approved") {
    throw new SourceAccessError("Source access review is not approved; no requests were made.");
  }
  if (!Number.isFinite(minIntervalMs) || minIntervalMs < 0) throw new Error("Invalid source request interval.");
  const robots = new Map();
  let requestsUsed = 0;
  let previousRequestAt = null;
  let queue = Promise.resolve();

  async function once(url) {
    if (++requestsUsed > source.limits.maxRequests) throw new SourceAccessError("Source request budget exhausted.");
    if (previousRequestAt !== null) {
      await pause(Math.max(0, minIntervalMs - (now().valueOf() - previousRequestAt)));
    }
    previousRequestAt = now().valueOf();
    const controller = new AbortController();
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new SourceAccessError("Source request timed out.");
        controller.abort(error);
        reject(error);
      }, source.limits.timeoutMs);
    });
    try {
      return await Promise.race([timeout, (async () => {
        const addresses = await lookup(url.hostname, { all: true, verbatim: true });
        if (!Array.isArray(addresses) || !addresses.length ||
            addresses.some(({ address, family }) => ![4, 6].includes(family) || !isPublicAddress(address))) {
          throw new SourceAccessError("Source DNS resolved to a non-public or invalid address.");
        }
        controller.signal.throwIfAborted();
        const response = await transport(url, {
          addresses, signal: controller.signal, maxBytes: source.limits.maxResponseBytes,
        });
        const body = Buffer.isBuffer(response.body) ? response.body : Buffer.from(response.body);
        if (body.length > source.limits.maxResponseBytes ||
            Number(response.headers["content-length"]) > source.limits.maxResponseBytes) {
          throw new SourceAccessError("Source response exceeds the byte limit.");
        }
        if (response.headers["content-encoding"] && response.headers["content-encoding"] !== "identity") {
          throw new SourceAccessError("Encoded source responses are not supported.");
        }
        return { ...response, body };
      })()]);
    } finally {
      clearTimeout(timer);
    }
  }

  async function document(value, { robotsDocument = false, visited = new Set() } = {}) {
    const url = validateSourceUrl(value, source);
    if (visited.has(url.href) || visited.size > 2) throw new SourceAccessError("Source redirect limit or cycle.");
    visited.add(url.href);
    if (!robotsDocument) {
      if (!robots.has(url.origin)) {
        const policy = await document(`${url.origin}/robots.txt`, { robotsDocument: true });
        if (new URL(policy.url).origin !== url.origin) throw new SourceAccessError("Cross-origin robots redirect.");
        robots.set(url.origin, robotsParser(`${url.origin}/robots.txt`, policy.body));
      }
      const policy = robots.get(url.origin);
      if (policy.isAllowed(url.href, userAgent) === false) throw new SourceAccessError("Source robots policy disallows this URL.");
      const delay = policy.getCrawlDelay(userAgent);
      if (delay !== undefined && (!Number.isFinite(delay) || delay * 1000 > minIntervalMs)) {
        throw new SourceAccessError("Source crawl-delay exceeds the configured request interval.");
      }
    }
    const response = await once(url);
    if (redirects.has(response.status)) {
      if (typeof response.headers.location !== "string" || !response.headers.location ||
          response.headers.location.length > 4096) throw new SourceAccessError("Invalid source redirect location.");
      const destination = new URL(response.headers.location, url).href;
      return document(destination, { robotsDocument, visited });
    }
    if (robotsDocument && response.status === 404) return { url: url.href, body: "", headers: response.headers };
    if (response.status !== 200) throw new SourceAccessError(`Source returned HTTP ${response.status}; no automatic retry.`);
    return {
      url: url.href, body: response.body.toString("utf8"), headers: response.headers,
      retrievedAt: now().toISOString(),
      rawHash: createHash("sha256").update(response.body).digest("hex"),
    };
  }

  return {
    get(value) {
      const operation = queue.then(() => document(value));
      // Preserve the caller's rejection while keeping the next queued request usable.
      queue = operation.catch(() => {});
      return operation;
    },
    get requestsUsed() { return requestsUsed; },
  };
}
