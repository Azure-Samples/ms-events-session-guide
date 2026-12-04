import test from "node:test";
import assert from "node:assert/strict";
import { createSourceClient, isPublicAddress } from "../scripts/automation/network.mjs";

export const source = () => ({
  schemaVersion: 1, id: "fixture-directory", version: "1.0.0", capability: "discovery",
  entryUrl: "https://events.microsoft.com/events", allowedHosts: ["events.microsoft.com"],
  limits: { maxRequests: 10, maxPages: 5, maxResponseBytes: 10000, timeoutMs: 1000 },
  accessReview: { status: "approved", reviewedAt: "2026-12-04T18:00:00Z" },
});
const publicDns = async () => [{ address: "20.112.52.29", family: 4 }];
const ok = (body, headers = {}) => ({ status: 200, headers, body });
const dependencies = (transport, rest = {}) => ({
  lookup: publicDns, transport, minIntervalMs: 0, pause: async () => {}, ...rest,
});

test("DISC-001: public address guard excludes private, mapped, metadata, multicast and reserved ranges", () => {
  for (const address of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254",
    "100.64.0.1", "0.0.0.0", "224.1.1.1", "192.0.2.1", "::1", "::", "fc00::1", "fe80::1",
    "ff00::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "bad"]) assert.equal(isPublicAddress(address), false, address);
  assert.equal(isPublicAddress("20.112.52.29"), true);
  assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
});

test("DISC-001: unapproved sources make no DNS or HTTP requests", () => {
  const input = source();
  input.accessReview.status = "pending";
  assert.throws(() => createSourceClient(input), /not approved/);
});

test("DISC-001: robots, approved hosts, DNS pinning and byte hashes", async () => {
  const seen = [];
  const client = createSourceClient(source(), dependencies(async (url, options) => {
    assert.deepEqual(options.addresses, await publicDns());
    seen.push(url.pathname);
    return ok(url.pathname === "/robots.txt" ? "User-agent: *\nAllow: /" : "payload");
  }));
  const response = await client.get(source().entryUrl);
  assert.deepEqual(seen, ["/robots.txt", "/events"]);
  assert.equal(response.body, "payload");
  assert.match(response.rawHash, /^[a-f0-9]{64}$/);
  assert.equal(client.requestsUsed, 2);
  await assert.rejects(client.get("https://unrelated.example/"), /allowlist/);
  await assert.rejects(client.get("http://events.microsoft.com/"), /HTTPS/);
  await assert.rejects(client.get("https://user:pass@events.microsoft.com/"), /allowlist/);
  await assert.rejects(client.get("https://events.microsoft.com:8080/"), /allowlist/);
  assert.equal(client.requestsUsed, 2);
});

test("DISC-001: private or mixed DNS answers never reach transport", async () => {
  for (const answers of [
    [{ address: "127.0.0.1", family: 4 }],
    [...await publicDns(), { address: "10.0.0.1", family: 4 }],
    [],
  ]) {
    let sent = false;
    const client = createSourceClient(source(), dependencies(async () => { sent = true; return ok(""); }, { lookup: async () => answers }));
    await assert.rejects(client.get(source().entryUrl), /non-public/);
    assert.equal(sent, false);
  }
});

test("DISC-001: robots denials, crawl delay and HTTP access errors fail explicitly", async () => {
  for (const text of ["User-agent: *\nDisallow: /events", "User-agent: *\nCrawl-delay: 5"]) {
    const client = createSourceClient(source(), dependencies(async () => ok(text)));
    await assert.rejects(client.get(source().entryUrl), /robots|crawl-delay/);
    assert.equal(client.requestsUsed, 1);
  }
  for (const status of [401, 403, 429, 500]) {
    const client = createSourceClient(source(), dependencies(async () => ({ status, headers: {}, body: "" })));
    await assert.rejects(client.get(source().entryUrl), new RegExp(`HTTP ${status}`));
    assert.equal(client.requestsUsed, 1);
  }
});

test("DISC-001: redirects are revalidated and cycles are bounded", async () => {
  const client = createSourceClient(source(), dependencies(async (url) => {
    if (url.pathname === "/robots.txt") return ok("User-agent: *\nAllow: /");
    return { status: 302, headers: { location: "https://127.0.0.1/" }, body: "" };
  }));
  await assert.rejects(client.get(source().entryUrl), /allowlist/);
  const cycle = createSourceClient(source(), dependencies(async (url) => {
    if (url.pathname === "/robots.txt") return ok("");
    return { status: 302, headers: { location: "/events" }, body: "" };
  }));
  await assert.rejects(cycle.get(source().entryUrl), /cycle/);
  const missingLocation = createSourceClient(source(), dependencies(async (url) =>
    url.pathname === "/robots.txt" ? ok("") : { status: 302, headers: {}, body: "" }));
  await assert.rejects(missingLocation.get(source().entryUrl), /redirect location/);
});

test("DISC-001: client policy is immutable after validation", async () => {
  const config = source();
  const client = createSourceClient(config, dependencies(async () => ok("")));
  config.allowedHosts.push("unrelated.example");
  config.limits.maxRequests = 10000;
  await assert.rejects(client.get("https://unrelated.example/"), /allowlist/);
});

test("DISC-001: request, byte, encoding and timeout budgets cannot yield success", async () => {
  const bounded = source();
  bounded.limits.maxRequests = bounded.limits.maxPages = 1;
  const requests = createSourceClient(bounded, dependencies(async () => ok("")));
  await assert.rejects(requests.get(bounded.entryUrl), /budget/);
  const oversized = createSourceClient(source(), dependencies(async () => ok("x".repeat(10001))));
  await assert.rejects(oversized.get(source().entryUrl), /byte limit/);
  const encoded = createSourceClient(source(), dependencies(async () => ok("x", { "content-encoding": "gzip" })));
  await assert.rejects(encoded.get(source().entryUrl), /Encoded/);
  const timed = source();
  timed.limits.timeoutMs = 5;
  const timeout = createSourceClient(timed, dependencies(async () => new Promise(() => {})));
  await assert.rejects(timeout.get(timed.entryUrl), /timed out/);
});
