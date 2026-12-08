import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile, rm, access, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join, dirname } from "node:path";

const root = resolve(new URL("..", import.meta.url).pathname);

async function fixture(t) {
  const dir = await realpath(await mkdtemp(join(tmpdir(), "event-command-")));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const repo = join(dir, "checkout with spaces");
  const bin = join(dir, "bin");
  const log = join(dir, "calls.jsonl");
  await mkdir(repo);
  await mkdir(bin);
  for (const name of ["helpers.sh", "Makefile"]) {
    await writeFile(join(repo, name), await readFile(join(root, name)));
  }
  await writeFile(join(bin, "npm"), `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
const script = args[2];
appendFileSync(process.env.WRAPPER_LOG, JSON.stringify({ args, cwd: process.cwd() }) + "\\n");
if (process.env.FAIL_SCRIPT === script) {
  console.error("Explicit fixture failure");
  process.exit(Number(process.env.FAIL_CODE || 23));
}
if (script === "preview:automation") {
  console.log(process.env.BAD_PREVIEW ? "invalid JSON" : JSON.stringify({
    serve: { command: process.execPath, args: ["-e", "console.log('fixture-server-started'); process.exit(Number(process.env.SERVER_CODE || 0))"],
      eventUrl: "http://127.0.0.1:1315/events/builders-2027/" }
  }));
}
`, { mode: 0o755 });
  const env = {
    ...process.env, PATH: `${bin}:${dirname(process.execPath)}:${process.env.PATH}`,
    WRAPPER_LOG: log, MAKEFLAGS: "", MFLAGS: "", MAKELEVEL: "0",
  };
  const run = (command, args, extra = {}) => spawnSync(command, args, {
    cwd: dir, env: { ...env, ...extra }, encoding: "utf8", timeout: 30_000,
  });
  return {
    repo,
    helper: (args = [], extra) => run("bash", [join(repo, "helpers.sh"), ...args], extra),
    make: (args = [], extra) => run("make", ["--no-print-directory", "-C", repo, ...args], extra),
    calls: async () => {
      try { return (await readFile(log, "utf8")).trim().split("\n").filter(Boolean).map(JSON.parse); }
      catch (error) { if (error.code === "ENOENT") return []; throw error; }
    },
  };
}

test("CLI-001: helper and default Make target only show help; invalid commands fail", async (t) => {
  const f = await fixture(t);
  for (const result of [f.helper(), f.helper(["--help"]), f.make()]) {
    assert.equal(result.status, 0, result.stderr);
    for (const command of ["dev", "discover", "ingest", "guide-task", "guide-evaluate", "prepare", "verify", "preview-serve"]) {
      assert.ok(result.stdout.includes(command), `Missing ${command}`);
    }
    assert.match(result.stdout, /no.*(?:inference|model)|not.*(?:inference|model)/i);
  }
  const invalid = f.helper(["unknown-command"]);
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /Unknown command/);
  assert.deepEqual(await f.calls(), []);
});

test("CLI-002/003: simple helpers and Make targets dispatch from a checkout with spaces", async (t) => {
  const f = await fixture(t);
  for (const [command, script] of [
    ["dev", "dev"], ["build", "build"], ["test", "test"], ["smoke", "test:e2e:smoke"],
    ["test-full", "test:e2e:full"], ["check", "test:pr"], ["preview", "preview:automation"], ["sources", "sources"],
  ]) {
    assert.equal(f.helper([command]).status, 0);
    assert.equal(f.make([command]).status, 0);
    for (const call of (await f.calls()).slice(-2)) {
      assert.deepEqual(call, { args: ["run", "--silent", script], cwd: f.repo });
    }
  }
  const literal = "--baseURL=https://example.com/a b/;echo not-a-command";
  assert.equal(f.helper(["build", literal]).status, 0);
  assert.deepEqual((await f.calls()).at(-1).args, ["run", "--silent", "build", "--", literal]);
});

test("CLI-002: discovery has explicit defaults, optional offline/clock inputs and a no-op warning", async (t) => {
  const f = await fixture(t);
  const result = f.make(["discover"]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /registry.*empty|empty.*registry/i);
  assert.deepEqual((await f.calls()).at(-1).args, [
    "run", "--silent", "discover:events", "--", "automation/discovery-sources.json", "automation/candidates.json",
  ]);
  const env = { REGISTRY: "source list.json", CANDIDATES: "previous state.json", RESPONSES: "offline map.json", AT: "2026-12-04T18:00:00Z" };
  assert.equal(f.make(["discover"], env).status, 0);
  assert.deepEqual((await f.calls()).at(-1).args.slice(4), [
    env.REGISTRY, env.CANDIDATES, env.RESPONSES, "--at", env.AT,
  ]);
  const literal = "$(touch unexpected-file)";
  assert.equal(f.helper(["discover", literal, "previous.json"]).status, 0);
  assert.equal((await f.calls()).at(-1).args[4], literal);
  await assert.rejects(access(join(f.repo, "unexpected-file")), /ENOENT/);
});

test("CLI-003: Make passes named automation artifacts literally without shell interpolation", async (t) => {
  const f = await fixture(t);
  const values = {
    SOURCE: "source file.json", EVENT: "event file.json", PREVIOUS: "old catalog.json",
    RESPONSES: "offline responses.json", CATALOG: "catalog 'quoted';file.json",
    CONFIG: "model config.json", PROPOSAL: "guide proposal.json", EVALUATION: "evaluation file.json",
    APPROVAL: "approval file.json", AUTHORIZED_TASK: "trusted task.json", KIND: "guides", FILE: "artifact file.json",
  };
  for (const [command, script, args] of [
    ["ingest", "ingest:catalog", [values.SOURCE, values.EVENT, values.PREVIOUS, "--offline", values.RESPONSES]],
    ["guide-task", "generate:guides", ["prepare", values.CATALOG, values.CONFIG]],
    ["guide-evaluate", "generate:guides", ["evaluate", values.CATALOG, values.PROPOSAL, values.EVALUATION]],
    ["prepare", "prepare:event", [values.CATALOG, values.PROPOSAL, values.EVALUATION, values.APPROVAL, values.AUTHORIZED_TASK]],
    ["validate", "validate:automation", [values.KIND, values.FILE, values.CATALOG]],
  ]) {
    const result = f.make([command], values);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual((await f.calls()).at(-1).args, ["run", "--silent", script, "--", ...args]);
  }
});

test("CLI-002: missing required Make inputs fail before launching npm", async (t) => {
  const f = await fixture(t);
  for (const [command, variable] of [
    ["ingest", "SOURCE"], ["guide-task", "CATALOG"], ["guide-evaluate", "CATALOG"],
    ["prepare", "CATALOG"], ["validate", "KIND"], ["map-catalog", "RAW"], ["assess-task", "CATALOG"],
    ["assess-validate", "CATALOG"],
  ]) {
    const result = f.make([command]);
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes(variable));
  }
  assert.deepEqual(await f.calls(), []);
});

test("A2/A3: canonical mapping and audience commands pass named paths without executing inference", async (t) => {
  const f = await fixture(t);
  const values = {
    RAW: "raw feed.json", EVENT: "event.json", PROVENANCE: "source evidence.json",
    CATALOG: "canonical catalog.json", AUDIENCES: "audience definitions.json", CONFIG: "model config.json",
    ASSESSMENT: "assessment.json", KIND: "guides", FILE: "proposal.json", V2_TASK: "trusted task.json",
  };
  for (const [command, script, args] of [
    ["map-catalog", "map:catalog", [values.RAW, values.EVENT, values.PROVENANCE]],
    ["assess-task", "assess:audiences", ["prepare", values.CATALOG, values.AUDIENCES, values.CONFIG]],
    ["assess-validate", "assess:audiences", ["validate", values.CATALOG, values.AUDIENCES, values.ASSESSMENT]],
    ["guide-task", "generate:guides", ["prepare", values.CATALOG, values.CONFIG, values.AUDIENCES, values.ASSESSMENT]],
    ["validate", "validate:automation", [values.KIND, values.FILE, values.CATALOG, values.V2_TASK]],
  ]) {
    const result = f.make([command], values);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual((await f.calls()).at(-1).args, ["run", "--silent", script, "--", ...args]);
  }
});

test("CLI-002/004: failures preserve helper exit status and stop sequential verification", async (t) => {
  const f = await fixture(t);
  const failed = f.helper(["discover"], { FAIL_SCRIPT: "discover:events", FAIL_CODE: "2" });
  assert.equal(failed.status, 2, failed.stderr);
  assert.match(failed.stderr, /Explicit fixture failure/);
  const result = f.make(["-j4", "verify"]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual((await f.calls()).slice(-3).map((call) => call.args[2]), [
    "test:pr", "test:e2e:full", "build",
  ]);
  const before = (await f.calls()).length;
  const stopped = f.helper(["verify"], { FAIL_SCRIPT: "test:pr" });
  assert.equal(stopped.status, 23);
  assert.deepEqual((await f.calls()).slice(before).map((call) => call.args[2]), ["test:pr"]);
  assert.match(await readFile(join(f.repo, "Makefile"), "utf8"), /^\.NOTPARALLEL:/m);
});

test("CLI-005: preview serving uses structured arguments and never starts after a failed build", async (t) => {
  const f = await fixture(t);
  const result = f.make(["preview-serve"]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /fixture-server-started/);
  assert.match(result.stdout, /Synthetic|synthetic/);
  assert.match(result.stdout, /http:\/\/127\.0\.0\.1:1315/);
  assert.equal(f.helper(["preview-serve"], { SERVER_CODE: "37" }).status, 37);
  const failed = f.helper(["preview-serve"], { FAIL_SCRIPT: "preview:automation" });
  assert.equal(failed.status, 23);
  assert.doesNotMatch(failed.stdout, /fixture-server-started/);
  const invalid = f.helper(["preview-serve"], { BAD_PREVIEW: "1" });
  assert.notEqual(invalid.status, 0);
  assert.doesNotMatch(invalid.stdout, /fixture-server-started/);
});

test("CLI-005: actual Make commands validate, ingest and preview offline; empty registry is not coverage", async (t) => {
  const run = (args) => spawnSync("make", ["--no-print-directory", ...args], {
    cwd: root, encoding: "utf8", timeout: 30_000,
  });
  const valid = run(["validate", "KIND=catalog", "FILE=tests/fixtures/automation/catalog.v1.json"]);
  assert.equal(valid.status, 0, valid.stderr);
  assert.equal(JSON.parse(valid.stdout).valid, true);
  const discovery = run(["discover"]);
  assert.equal(discovery.status, 0, discovery.stderr);
  assert.match(discovery.stderr, /empty.*registry|registry.*empty/i);
  assert.deepEqual(JSON.parse(discovery.stdout).sources, []);
  const ingestion = run(["ingest", "SOURCE=tests/fixtures/automation/ingestion/source.json",
    "EVENT=tests/fixtures/automation/ingestion/event.json", "RESPONSES=tests/fixtures/automation/ingestion/responses.json"]);
  assert.equal(ingestion.status, 0, ingestion.stderr);
  const result = JSON.parse(ingestion.stdout);
  assert.equal(result.mode, "offline");
  assert.equal(result.catalog.instances.length, 2);
  const built = run(["preview"]);
  assert.equal(built.status, 0, built.stderr);
  const preview = JSON.parse(built.stdout);
  assert.ok(preview.previewDir.startsWith(resolve(root, "test-results/automation-preview-")));
  t.after(() => rm(preview.previewDir, { recursive: true, force: true }));
  assert.equal(preview.kind, "synthetic-publication-preview");
  assert.match(await readFile(`${preview.publicDir}${preview.eventPath}index.html`, "utf8"), /source-provenance/);
});
