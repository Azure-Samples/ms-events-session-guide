import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";

test("P5 preview command generates a synthetic isolated site, not a deployment", async (t) => {
  const result = spawnSync(process.execPath, ["scripts/automation/preview.mjs"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const preview = JSON.parse(result.stdout);
  assert.ok(preview.previewDir.startsWith(resolve("test-results/automation-preview-")));
  t.after(() => rm(preview.previewDir, { recursive: true, force: true }));
  assert.equal(preview.kind, "synthetic-publication-preview");
  assert.equal(preview.serve.command, "hugo");
  assert.ok(preview.serve.args.includes("1315"));
  const events = JSON.parse(await readFile(`${preview.publicDir}/api/v1/events.json`, "utf8"));
  assert.ok(events.events.some((event) => event.id === "builders-2027"));
  const html = await readFile(`${preview.publicDir}${preview.eventPath}index.html`, "utf8");
  assert.match(html, /Fixture preview: test events only/);
  assert.match(html, /source-provenance/);
  assert.match(await readFile(`${preview.publicDir}/agents.md`, "utf8"), /automation-v1/);
  const invalid = spawnSync(process.execPath, ["scripts/automation/preview.mjs", "--publish"], { encoding: "utf8" });
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, "");
});

test("preview workflow is manual, read-only, SHA-pinned and cannot run inference or deploy", async () => {
  const workflow = await readFile(".github/workflows/event-automation-preview.yml", "utf8");
  const triggers = workflow.split(/^on:\s*$/m)[1].split(/^permissions:/m)[0];
  assert.deepEqual([...triggers.matchAll(/^  ([a-z_]+):/gm)].map(([, event]) => event), ["workflow_dispatch"]);
  assert.match(workflow, /permissions:\n  contents: read/);
  assert.doesNotMatch(workflow, /schedule:|pull_request_target|copilot-requests:|secrets\.|pages: write|id-token: write|contents: write|deploy-pages/);
  assert.match(workflow, /run: npm run preview:automation/);
  assert.match(workflow, /retention-days: 7/);
  assert.ok(workflow.includes("/hugo_${HUGO_VERSION}_checksums.txt"));
  for (const [, ref] of workflow.matchAll(/uses: ([^\s]+)/g)) assert.match(ref, /@[a-f0-9]{40}$/);
});
