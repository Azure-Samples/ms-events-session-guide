// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { mkdir, mkdtemp } from "node:fs/promises";
import { resolve } from "node:path";
import { buildPublicationSite } from "../../tests/helpers/automation-publication.mjs";

try {
  if (process.argv.length !== 2) throw new Error("Usage: node scripts/automation/preview.mjs (synthetic fixtures only)");
  await mkdir("test-results", { recursive: true });
  const dir = await mkdtemp(resolve("test-results/automation-preview-"));
  const preview = await buildPublicationSite(dir, { prefix: "" });
  console.log(JSON.stringify({
    schemaVersion: 1, kind: "synthetic-publication-preview", previewDir: dir,
    publicDir: preview.out, bindings: preview.bundle.bindings,
    eventPath: `/events/${preview.bundle.eventId}/`, agentsPath: "/agents.md",
    serve: {
      command: "hugo",
      args: ["server", "--config", `hugo.toml,${dir}/hugo.toml`, "--bind", "127.0.0.1",
        "--port", "1315", "--baseURL", "http://127.0.0.1:1315/", "--disableFastRender"],
      eventUrl: `http://127.0.0.1:1315/events/${preview.bundle.eventId}/`,
    },
    limitations: "Synthetic fixture only: not real AI recommendations or human approval. Built offline without publication, inference, credentials or deployment. Server not started. Do not copy fixture events into production.",
  }));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
