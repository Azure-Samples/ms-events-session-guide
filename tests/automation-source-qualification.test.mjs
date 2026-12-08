import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { validateContract } from "../scripts/automation/contracts.mjs";
import { describeSourceQualifications } from "../scripts/automation/source-qualification.mjs";

const root = resolve(new URL("..", import.meta.url).pathname);
const path = resolve(root, "automation/source-qualification.json");
const catalog = JSON.parse(await readFile(path, "utf8"));
const clone = () => structuredClone(catalog);

test("SRC-001/004: researched catalog separates official-domain eligibility from live readiness without mutation", () => {
  const before = clone();
  const result = describeSourceQualifications(catalog);
  assert.equal(validateContract("source-qualification", catalog), catalog);
  assert.deepEqual(catalog, before);
  assert.deepEqual(result.summary, { assessed: 11, domainEligible: 11, automatedDiscoveryReady: 0 });
  assert.deepEqual(result.ownershipRoots, ["microsoft.com"]);
  assert.equal(result.sources[0].id, "microsoft-events");
  assert.equal(result.sources.find((source) => source.id === "microsoft-learn-shows").scope, "archive");
  for (const source of result.sources) {
    assert.equal(source.domainEligible, true);
    assert.equal(source.automatedDiscoveryReady, false);
    assert.ok(["pending", "blocked"].includes(source.accessReview));
    assert.ok(source.evidence.length && source.blockers.length);
  }
  assert.match(result.limitations, /not.*(?:approval|authorization)/i);
  assert.deepEqual(describeSourceQualifications(catalog), result);
  result.sources[0].blockers.length = 0;
  assert.deepEqual(catalog, before);
});

test("SRC-006: source qualification serves multi-session recommendations, not a general events feed", () => {
  const result = describeSourceQualifications(catalog);
  assert.deepEqual(result.eventPolicy, {
    purpose: "session-recommendations", minimumDistinctSessions: 2,
    singleSessionEvents: "exclude-by-default", requireSameEventEdition: true,
    requireUsableCatalog: true, organizerReview: "per-event",
  });
  const community = result.sources.find((source) => source.id === "fabric-community-events");
  assert.equal(community.scope, "community-hub");
  assert.equal(community.publisherContext, "community-content");
  for (const change of [
    (input) => { input.eventPolicy.minimumDistinctSessions = 1; },
    (input) => { input.eventPolicy.requireSameEventEdition = false; },
    (input) => { input.eventPolicy.requireUsableCatalog = false; },
  ]) {
    const input = clone();
    change(input);
    assert.throws(() => describeSourceQualifications(input));
  }
});

test("SRC-002: lookalikes, wildcard/IP hosts and unapproved root policies are rejected", () => {
  for (const host of [
    "microsoft.com.evil.example", "evil-microsoft.com", "microsoft.example", "*.microsoft.com",
    "127.0.0.1", "microsoft.com.", "DEVELOPER.microsoft.com",
  ]) {
    const input = clone();
    input.sources[0].reviewedHosts.push(host);
    assert.throws(() => describeSourceQualifications(input), /Microsoft|reviewedHosts|source-qualification/);
  }
  const changedPolicy = clone();
  changedPolicy.ownershipRoots.push("example.com");
  assert.throws(() => describeSourceQualifications(changedPolicy), /source-qualification/);
});

test("SRC-002/003: every URL, including evidence and redirects, requires reviewed exact HTTPS hosts", () => {
  for (const field of ["entryUrl", "destinationUrl", "redirect", "evidence"]) {
    for (const url of [
      "http://developer.microsoft.com/", "https://developer.microsoft.com:8443/",
      "https://microsoft.com@evil.example/", "https://user:password@developer.microsoft.com/",
      "https://unreviewed.microsoft.com/", "https://developer.microsoft.com.evil.example/",
      "https://developer.microsoft.com/unsafe path",
    ]) {
      const input = clone();
      if (field === "redirect") input.sources[0].redirects.push(url);
      else if (field === "evidence") input.sources[0].evidence[0].url = url;
      else input.sources[0][field] = url;
      assert.throws(() => describeSourceQualifications(input), undefined, `${field}: ${url}`);
    }
  }
});

test("SRC-003: known Microsoft redirect transitions are explicit and cannot hide a different destination", () => {
  const tour = catalog.sources.find((source) => source.id === "microsoft-frontier-tour");
  assert.equal(new URL(tour.entryUrl).hostname, "aitour.microsoft.com");
  assert.equal(new URL(tour.destinationUrl).hostname, "frontiertour.microsoft.com");
  assert.deepEqual(tour.redirects, [tour.destinationUrl]);
  const input = clone();
  input.sources.find((source) => source.id === "microsoft-reactor").redirects
    .push("https://developer.microsoft.com/another-destination/");
  assert.throws(() => describeSourceQualifications(input), /redirect.*destination/i);
});

test("SRC-004/005: strict schema rejects forged approval/readiness, duplicate identities and missing evidence", () => {
  for (const change of [
    (input) => { input.sources[0].status = "qualified"; },
    (input) => { input.sources[0].accessReview = "approved"; },
    (input) => { input.sources[0].automatedDiscoveryReady = true; },
    (input) => { input.sources[0].blockers = []; },
    (input) => { input.sources[0].evidence = []; },
    (input) => { input.sources[1].id = input.sources[0].id; },
    (input) => { input.assessedOn = "2026-02-30"; },
  ]) {
    const input = clone();
    change(input);
    assert.throws(() => describeSourceQualifications(input));
  }
});

test("SRC-004/005: CLI and Make list offline; malformed catalogs fail without success output or registry writes", async (t) => {
  const before = await readFile(resolve(root, "automation/discovery-sources.json"), "utf8");
  const stateBefore = await readFile(resolve(root, "automation/candidates.json"), "utf8");
  const make = spawnSync("make", ["--no-print-directory", "sources"], { cwd: root, encoding: "utf8" });
  assert.equal(make.status, 0, make.stderr);
  assert.equal(make.stderr, "");
  assert.deepEqual(JSON.parse(make.stdout), describeSourceQualifications(catalog));
  const validation = spawnSync(process.execPath, ["scripts/automation/validate.mjs", "source-qualification", path], {
    cwd: root, encoding: "utf8",
  });
  assert.equal(validation.status, 0, validation.stderr);
  assert.equal(JSON.parse(validation.stdout).valid, true);
  const dir = await mkdtemp(join(tmpdir(), "source-qualification-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const outside = spawnSync(process.execPath, [resolve(root, "scripts/automation/sources.mjs")], {
    cwd: dir, encoding: "utf8",
  });
  assert.equal(outside.status, 0, outside.stderr);
  assert.deepEqual(JSON.parse(outside.stdout), describeSourceQualifications(catalog));
  const invalidPath = join(dir, "bad catalog.json");
  const bad = clone();
  bad.sources[0].reviewedHosts.push("microsoft.com.evil.example");
  await writeFile(invalidPath, JSON.stringify(bad));
  for (const args of [[invalidPath], [path, path]]) {
    const result = spawnSync(process.execPath, [resolve(root, "scripts/automation/sources.mjs"), ...args], {
      cwd: dir, encoding: "utf8",
    });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Source qualification failed/);
  }
  assert.equal(await readFile(resolve(root, "automation/discovery-sources.json"), "utf8"), before);
  assert.equal(await readFile(resolve(root, "automation/candidates.json"), "utf8"), stateBefore);
});
