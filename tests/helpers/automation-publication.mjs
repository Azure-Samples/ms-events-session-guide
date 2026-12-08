// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { cp, mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { publicationFixture } from "../fixtures/automation/publication/fixture.mjs";
import { prepareEventBundle } from "../../scripts/automation/publication.mjs";

export function enrichedPublicationFixture(change = () => {}) {
  return publicationFixture((input) => {
    const first = input.catalog.instances[0];
    const proof = (value, excerpt) => ({
      value, evidence: { url: first.officialUrl, observedAt: input.catalog.provenance.retrievedAt, excerpt },
    });
    first.attendance.liveOnline = proof(true, "Synthetic fixture: this occurrence will be livestreamed.");
    first.attendance.onsite = proof(false, "Synthetic fixture: there is no onsite audience.");
    first.attendance.recording = proof(false, "Synthetic fixture: this occurrence will not be recorded.");
    first.description = "Synthetic enriched fixture: review failure scenarios. <b>Not executable HTML.</b>";
    input.catalog.instances.push(
      { ...structuredClone(first), id: "canceled-earlier-repeat", status: "canceled", start: "2027-03-14T08:00:00Z", end: "2027-03-14T09:00:00Z" },
      { ...structuredClone(first), id: "repeat-occurrence", start: "2027-03-15T18:00:00Z", end: "2027-03-15T19:00:00Z" },
      { ...structuredClone(first), id: "canceled-occurrence", sessionId: "canceled-session", code: "CAN01", title: "Canceled fixture session", status: "canceled" },
      {
        ...structuredClone(first), id: "unscheduled-occurrence", sessionId: "unscheduled-session", code: "TBD01",
        title: "Unscheduled fixture session", status: "unscheduled", start: null, end: null, duration: 0,
        officialUrl: null,
        attendance: Object.fromEntries(["onsite", "liveOnline", "recording"].map((key) => [key, { value: null, evidence: null }])),
      },
    );
    for (const segment of input.evaluation.segments) {
      segment.coverage = [...new Set(input.catalog.instances.map((row) => row.sessionId))].map((sessionId) => ({
        sessionId, decision: sessionId === first.sessionId ? "selected" : "not-selected",
        reason: sessionId === first.sessionId ? "Synthetic fixture supports the reviewed learning outcome." :
          "Synthetic canceled/unscheduled alternative is not an attendance recommendation.",
        supportingUrls: [input.catalog.provenance.sourceUrl],
      }));
    }
    change(input);
  });
}

export async function buildPublicationSite(dir, { prefix = "/repo", destination, mutate, expectedError, change, input: suppliedInput } = {}) {
  const root = resolve(new URL("../..", import.meta.url).pathname);
  const input = suppliedInput ?? enrichedPublicationFixture(change);
  const bundle = prepareEventBundle(input);
  await mkdir(dir, { recursive: true });
  await cp(`${root}/tests/fixtures/content`, `${dir}/content`, { recursive: true });
  for (const file of bundle.files) {
    if (!new RegExp(`^content/events/${bundle.eventId}/(?:index\\.md|catalog\\.json|guides\\.json)$`).test(file.path)) {
      throw new Error("Unexpected preview bundle file.");
    }
    await mkdir(resolve(dir, file.path, ".."), { recursive: true });
    await writeFile(resolve(dir, file.path), file.content);
  }
  if (mutate) await mutate({ dir, input, bundle });
  const config = `${dir}/hugo.toml`;
  await writeFile(config, `contentDir = ${JSON.stringify(`${dir}/content`)}\nresourceDir = ${JSON.stringify(`${dir}/resources`)}\n[params]\nfixturePreview = true\n`);
  const out = destination || `${dir}/public`;
  const result = spawnSync("hugo", ["--config", `hugo.toml,${config}`, "--destination", out,
    "--baseURL", `http://127.0.0.1:1414${prefix}/`, "--cacheDir", `${dir}/cache`], {
    cwd: root, encoding: "utf8", env: { ...process.env, HUGO_TELEMETRY_ENABLED: "false" },
  });
  if (expectedError) {
    if (result.status === 0 || !expectedError.test(result.stderr)) {
      throw new Error(`Expected enriched build rejection ${expectedError}: ${result.stdout}\n${result.stderr}`);
    }
  } else if (result.status !== 0) throw new Error(`Enriched build failed: ${result.stdout}\n${result.stderr}`);
  return { out, prefix, input, bundle, result };
}

export async function buildBrowserPublicationSites(root, tier) {
  const sites = {};
  for (const variant of tier === "smoke" ? ["original"] : ["original", "updated"]) {
    const prefix = `/automation-${variant}`;
    const site = await buildPublicationSite(`${root}-publication/${variant}`, {
      prefix, destination: resolve(root, `.${prefix}`),
      change: variant === "updated" ? (input) => {
        for (const row of input.catalog.instances.filter((instance) => instance.sessionId === "session-1")) {
          row.officialUrl = "https://example.microsoft.com/updated-session";
          row.attendance.liveOnline = {
            value: false, evidence: { url: row.officialUrl, observedAt: input.catalog.provenance.retrievedAt,
              excerpt: "Synthetic updated fixture: not livestreamed." },
          };
        }
      } : undefined,
    });
    sites[variant] = {
      prefix, event: site.input.catalog.event, first: site.input.catalog.instances[0],
      retrievedAt: site.input.catalog.provenance.retrievedAt, bindings: site.bundle.bindings,
    };
  }
  return sites;
}
