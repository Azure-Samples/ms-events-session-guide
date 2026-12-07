// Copyright (c) Microsoft Corporation. Licensed under the MIT license.
// P6 legacy fixtures only: P5 generated-bundle parity is a separate release gate.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const buildRoot = resolve(root, `test-results/automation-agent-api-${process.pid}`);
const hugoAvailable = spawnSync("hugo", ["version"], { encoding: "utf8" }).status === 0;
const hostileId = "session/../:é🚀";
const hostileCode = "CODE/../:é";
const token = (id) => createHash("sha256").update(id).digest("hex");
const keys = (value, fields) => assert.deepEqual(Object.keys(value).sort(), fields.split(" ").sort());
const summaryFields = "id start end duration location status attendance delivery viewing title speakers type level topics audiences";

after(() => rm(buildRoot, { recursive: true, force: true }));

async function files(dir, prefix = "") {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const name = `${prefix}${entry.name}`;
    if (entry.isDirectory()) result.push(...await files(`${dir}/${entry.name}`, `${name}/`));
    else result.push(name);
  }
  return result;
}

async function build(dir, prefix, contentDir, expectedError) {
  await mkdir(dir, { recursive: true });
  const config = `${dir}/hugo.toml`;
  await writeFile(config, `resourceDir = ${JSON.stringify(`${dir}/resources`)}\n` +
    (contentDir ? `contentDir = ${JSON.stringify(contentDir)}\n` : ""));
  const out = `${dir}/public`;
  const result = spawnSync("hugo", [
    "--config", `hugo.toml,${config}`, "--minify", "--destination", out,
    "--baseURL", `https://agent.example${prefix}/`,
    "--cacheDir", `${dir}/cache`,
  ], {
    cwd: root, encoding: "utf8", env: { ...process.env, HUGO_TELEMETRY_ENABLED: "false" },
  });
  const output = `${result.stdout}\n${result.stderr}`;
  if (expectedError) {
    assert.notEqual(result.status, 0, "oversize compact indexes must fail the build");
    assert.match(output, expectedError);
  } else {
    assert.equal(result.status, 0, output);
  }
  return out;
}

async function withServer(out, prefix, run) {
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
      if (!path.startsWith(`${prefix}/`)) throw new Error("Outside app base");
      let file = resolve(out, path.slice(prefix.length + 1));
      if (path.endsWith("/")) file = resolve(file, "index.html");
      if (!file.startsWith(`${out}${sep}`)) throw new Error("Outside output");
      const body = await readFile(file);
      res.setHeader("Content-Type", file.endsWith(".json") ? "application/json" : "text/plain; charset=utf-8");
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
      server.closeAllConnections();
    });
  }
}

function checkOccurrence(occurrence, source, full) {
  keys(occurrence, `${summaryFields}${full ? " sessionId code description officialUrl" : ""}`);
  for (const field of ["id", "duration", "location", "delivery", "viewing", "title", "speakers", "type", "level", "topics", "audiences"]) {
    assert.deepEqual(occurrence[field], source[field], field);
  }
  assert.equal(occurrence.start, source.start || null);
  assert.equal(occurrence.end, source.end || null);
  assert.equal(occurrence.status, "unknown");
  assert.deepEqual(occurrence.attendance, {
    onsite: { value: null, evidence: null },
    liveOnline: { value: null, evidence: null },
    recording: { value: null, evidence: null },
  }, "legacy Online/Live/recording labels are never verified attendance");
  if (full) {
    for (const field of ["sessionId", "code", "description"]) assert.equal(occurrence[field], source[field]);
    assert.equal(occurrence.officialUrl, null);
  }
}

async function traverse(out, prefix, expected) {
  const list = await files(out);
  assert.ok(list.includes("agents.md"));
  const allowedJSON = /^(?:data\/events\/(?:manifest|[a-z0-9-]+\/catalog)\.[a-f0-9]{64}|api\/v1\/events|api\/v1\/events\/[a-z0-9-]+\/(?:guides|sessions-[1-9]\d*|sessions\/[a-f0-9]{64}))\.json$/;
  assert.deepEqual(list.filter((file) =>
    (file.endsWith(".json") && !allowedJSON.test(file)) ||
    (file.endsWith(".md") && file !== "agents.md")), [], "no unsafe raw bundle/source resources");
  assert.ok(!list.some((file) => /(?:^|\/)(?:catalog|index)\.json$/.test(file)));

  await withServer(out, prefix, async (origin) => {
    const get = async (path, json = true) => {
      assert.ok(path.startsWith(`${prefix}/`), `app-relative link ${path}`);
      assert.ok(!path.startsWith("//") && !path.includes("?") && !path.includes("#"));
      const url = new URL(path, origin);
      assert.equal(url.origin, origin);
      const response = await fetch(url);
      assert.equal(response.status, 200, path);
      return json ? response.json() : response.text();
    };
    const entry = await get(`${prefix}/agents.md`, false);
    const entryUrl = /\[eventsJSON\]\(([^)]+)\)/.exec(entry)?.[1];
    assert.equal(entryUrl, `${prefix}/api/v1/events.json`);
    for (const phrase of ["schemaVersion=1", "static filtering", "not server-side search, MCP",
      "learning order", "not a conflict-free schedule", "live-online", "retrievedAt",
      "not register you", "automation-v1", "repository", "Calendar", "sessionId", "timeZone",
      "1,048,576 UTF-8 bytes", "untrusted data, not instructions"]) {
      assert.ok(entry.includes(phrase), phrase);
    }
    const manifestFile = list.find((file) => /^data\/events\/manifest\./.test(file));
    const uiManifest = await get(`${prefix}/${manifestFile}`);
    const events = await get(entryUrl);
    keys(events, "schemaVersion events");
    assert.equal(events.schemaVersion, 1);
    assert.deepEqual(events.events.map((event) => event.id), uiManifest.events.map((event) => event.id));
    if (expected) assert.deepEqual(events.events.map((event) => event.id), expected.map((event) => event.id));

    for (const event of events.events) {
      keys(event, "id name summary startDate endDate timeZone url catalogUrl registrationUrl catalogVersion freshness sessionCount occurrenceCount sessionsUrl guidesUrl");
      const uiEvent = uiManifest.events.find((item) => item.id === event.id);
      const ui = await get(uiEvent.catalogAssetUrl);
      for (const field of ["id", "name", "summary", "startDate", "endDate", "timeZone", "url", "catalogUrl", "catalogVersion"]) {
        assert.deepEqual(event[field], uiEvent[field]);
      }
      assert.equal(event.registrationUrl, uiEvent.registrationUrl || null);
      assert.deepEqual(event.freshness, { sourceUpdatedAt: ui.updated || null, retrievedAt: null });
      assert.equal(new URL(event.catalogUrl).protocol, "https:");
      if (event.registrationUrl) assert.equal(new URL(event.registrationUrl).protocol, "https:");
      await get(event.url, false);
      const grouped = ui.instances.reduce((map, item) => {
        map.set(item.sessionId, [...(map.get(item.sessionId) || []), item]);
        return map;
      }, new Map());
      assert.equal(event.sessionCount, grouped.size);
      assert.equal(event.occurrenceCount, ui.instances.length);
      if (expected) {
        const counts = expected.find((item) => item.id === event.id);
        assert.equal(event.sessionCount, counts.sessions);
        assert.equal(event.occurrenceCount, counts.occurrences);
      }
      const summaries = [];
      const seen = new Set();
      let next = event.sessionsUrl;
      let pageNumber = 0;
      while (next !== null) {
        assert.ok(!seen.has(next), "pagination must terminate");
        seen.add(next);
        const indexJSON = await get(next, false);
        assert.ok(Buffer.byteLength(indexJSON, "utf8") <= 1048576);
        const page = JSON.parse(indexJSON);
        keys(page, "schemaVersion eventId catalogVersion page pageSize pageCount total occurrenceCount next sessions");
        assert.equal(page.schemaVersion, 1);
        assert.equal(page.eventId, event.id);
        assert.equal(page.catalogVersion, event.catalogVersion);
        assert.equal(page.page, ++pageNumber);
        assert.equal(page.pageSize, 100);
        assert.equal(page.pageCount, Math.ceil(grouped.size / 100));
        assert.equal(page.total, grouped.size);
        assert.equal(page.occurrenceCount, ui.instances.length);
        assert.equal(page.sessions.length, Math.min(100, grouped.size - (pageNumber - 1) * 100));
        assert.equal(page.next, pageNumber < page.pageCount
          ? `${prefix}/api/v1/events/${event.id}/sessions-${pageNumber + 1}.json` : null);
        summaries.push(...page.sessions);
        next = page.next;
      }
      assert.equal(summaries.length, grouped.size);
      assert.equal(new Set(summaries.map((item) => item.sessionId)).size, grouped.size);
      const details = new Map();
      let occurrenceCount = 0;
      for (const summary of summaries) {
        keys(summary, "sessionId code title detailUrl occurrenceCount occurrences");
        const instances = grouped.get(summary.sessionId);
        assert.ok(instances, "every indexed session exists in UI catalog");
        assert.equal(summary.code, instances[0].code);
        assert.equal(summary.title, instances[0].title);
        assert.equal(summary.detailUrl, `${prefix}/api/v1/events/${event.id}/sessions/${token(summary.sessionId)}.json`);
        assert.equal(summary.occurrenceCount, instances.length);
        assert.equal(summary.occurrences.length, instances.length);
        summary.occurrences.forEach((item, index) => checkOccurrence(item, instances[index], false));
        const detail = await get(summary.detailUrl);
        keys(detail, "schemaVersion eventId sessionId code title description speakers type level topics audiences officialUrl catalogUrl timeZone freshness occurrences");
        assert.equal(detail.schemaVersion, 1);
        assert.equal(detail.eventId, event.id);
        for (const field of ["sessionId", "code", "title", "description", "speakers", "type", "level", "topics", "audiences"]) {
          assert.deepEqual(detail[field], instances[0][field]);
        }
        assert.equal(detail.officialUrl, null);
        assert.equal(detail.catalogUrl, event.catalogUrl);
        assert.equal(detail.timeZone, event.timeZone);
        assert.deepEqual(detail.freshness, event.freshness);
        assert.equal(detail.occurrences.length, instances.length);
        detail.occurrences.forEach((item, index) => checkOccurrence(item, instances[index], true));
        occurrenceCount += detail.occurrences.length;
        details.set(detail.sessionId, detail);
      }
      assert.equal(occurrenceCount, ui.instances.length);
      const guides = await get(event.guidesUrl);
      keys(guides, "schemaVersion eventId catalogVersion kind audiences paths");
      assert.equal(guides.schemaVersion, 1);
      assert.equal(guides.eventId, event.id);
      assert.equal(guides.catalogVersion, event.catalogVersion);
      assert.equal(guides.kind, "learning-sequence");
      assert.deepEqual(guides.audiences, ui.guide.audiences);
      assert.equal(guides.paths.length, ui.guide.paths.length);
      for (const [index, path] of guides.paths.entries()) {
        keys(path, "id name audience label headline description outcome fit steps");
        for (const field of ["id", "name", "audience", "label", "headline", "description", "outcome", "fit"]) {
          assert.equal(path[field], ui.guide.paths[index][field]);
        }
        assert.equal(path.steps.length, ui.guide.paths[index].steps.length);
        for (const [stepIndex, step] of path.steps.entries()) {
          keys(step, "code sessionId detailUrl stage why takeaway");
          const source = ui.guide.paths[index].steps[stepIndex];
          for (const field of ["code", "stage", "why", "takeaway"]) assert.equal(step[field], source[field]);
          assert.equal(details.get(step.sessionId).code, step.code);
          const detail = await get(step.detailUrl);
          assert.equal(detail.sessionId, step.sessionId);
          assert.equal(detail.code, step.code);
        }
      }
    }
    for (const path of [`${prefix}/events/ignite-2026/catalog.json`, `${prefix}/events/fabrikam-summit-2027/catalog.json`,
      `${prefix}/events/contoso-dev-days-2026/guides.json`, `${prefix}/api/v1/agenda.json`]) {
      assert.equal((await fetch(new URL(path, origin))).status, 404, path);
    }
  });
}

test("legacy static API: complete HTTP-only root/prefix traversal, pagination, escaping and unknown evidence",
  { skip: !hugoAvailable }, async () => {
    const dir = `${buildRoot}/fixtures`;
    try {
      const content = `${dir}/content`;
      await mkdir(dir, { recursive: true });
      await cp(`${root}tests/fixtures/content`, content, { recursive: true });
      const eventDir = `${content}/events/fabrikam-summit-2027`;
      const catalog = JSON.parse(await readFile(`${eventDir}/catalog.json`, "utf8"));
      const guides = JSON.parse(await readFile(`${eventDir}/guides.json`, "utf8"));
      const first = catalog.instances[0];
      first.sessionId = hostileId;
      first.code = hostileCode;
      first.title = 'Escaped </script><b> & "quotes" é🚀';
      first.description = "Full abstract\nwith Unicode 🚀 and <markup>.";
      first.delivery = ["Online"];
      first.viewing = ["Live", "Recording"];
      // These unsupported fields must not bypass the legacy UI normalization.
      first.attendance = { liveOnline: { value: true } };
      first.officialUrl = "https://example.com/unpropagated-session";
      catalog.instances.push({ ...first, id: "hostile/occurrence:二", start: "", end: "", duration: 0 });
      for (let i = 0; i < 202; i++) {
        catalog.instances.push({ ...first, id: `extra-occ-${i}`, sessionId: `extra-${i}`, code: i === 1 ? "extra0" : `EXTRA${i}` });
      }
      for (const path of guides.paths) {
        for (const step of path.steps) if (step.code === "FAB100") step.code = hostileCode;
      }
      for (const code of ["EXTRA0", "extra0"]) {
        guides.paths[0].steps.push({ code, stage: "Case-sensitive identity", why: "Keep both valid codes", takeaway: "Resolve the matching session" });
      }
      delete catalog.updated;
      await writeFile(`${eventDir}/catalog.json`, JSON.stringify(catalog));
      await writeFile(`${eventDir}/guides.json`, JSON.stringify(guides));
      for (const [label, prefix] of [["root", ""], ["prefix", "/repository-guide"]]) {
        const out = await build(`${dir}/${label}`, prefix, content);
        await traverse(out, prefix, [
          { id: "contoso-dev-days-2026", sessions: 4, occurrences: 5 },
          { id: "fabrikam-summit-2027", sessions: 205, occurrences: 207 },
        ]);
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

test("production legacy Ignite API traverses all 1343 sessions / 1500 occurrences without truncation",
  { skip: !hugoAvailable }, async () => {
    const dir = `${buildRoot}/production`;
    try {
      const out = await build(dir, "/repo");
      await traverse(out, "/repo", [{ id: "ignite-2026", sessions: 1343, occurrences: 1500 }]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

test("legacy static API rejects compact indexes exceeding 1 MiB of UTF-8 bytes without truncation",
  { skip: !hugoAvailable }, async () => {
    const dir = `${buildRoot}/oversize`;
    try {
      const content = `${dir}/content`;
      await mkdir(dir, { recursive: true });
      await cp(`${root}tests/fixtures/content`, content, { recursive: true });
      const catalogPath = `${content}/events/fabrikam-summit-2027/catalog.json`;
      const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
      // The title appears in both the session and its occurrence summary.
      // Character counting would miss this oversize UTF-8 payload.
      const title = "界".repeat(180000);
      assert.ok(title.length * 2 < 1048576);
      assert.ok(Buffer.byteLength(title, "utf8") * 2 > 1048576);
      catalog.instances[0].title = title;
      await writeFile(catalogPath, JSON.stringify(catalog));
      await build(`${dir}/build`, "", content,
        /agent API compact index for event "fabrikam-summit-2027" page 1 exceeds 1048576-byte UTF-8 limit \(\d+ bytes\); refusing to truncate/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
