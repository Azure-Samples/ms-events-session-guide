import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, writeFile, readdir, symlink, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";

const workflow = await readFile(new URL("../.github/workflows/e2e.yml", import.meta.url), "utf8");
const steps = workflow.split(/^      - name: /m).slice(1);
function step(name) {
  const found = steps.find((source) => source.startsWith(`${name}\n`));
  assert.ok(found, `Missing step: ${name}`);
  return found;
}

test("PERF-002: cache shell commands handle real find batching, spaces, empty caches and regular packages only", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "browser apt cache-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const archives = join(root, "system archives");
  const cache = join(root, "playwright-apt");
  const bin = join(root, "bin");
  await Promise.all([archives, cache, bin].map((path) => mkdir(path)));
  await writeFile(join(bin, "sudo"), '#!/usr/bin/env bash\nexec "$@"\n', { mode: 0o755 });
  await writeFile(join(bin, "cp"), `#!/usr/bin/env node
const { copyFileSync } = require("node:fs");
const { join, basename } = require("node:path");
const [targetFlag, target, separator, ...files] = process.argv.slice(2);
if (targetFlag !== "-t" || separator !== "--" || files.length === 0) throw new Error("Invalid GNU cp batch arguments");
for (const file of files) copyFileSync(file, join(target, basename(file)));
`, { mode: 0o755 });
  const run = (name) => {
    const script = step(name).split("        run: |\n")[1]
      .split("\n").map((line) => line.replace(/^          /, "")).join("\n")
      .replaceAll("/var/cache/apt/archives", JSON.stringify(archives));
    const result = spawnSync("bash", ["-euo", "pipefail", "-c", script], {
      encoding: "utf8", env: {
        ...process.env, RUNNER_TEMP: root, PATH: `${bin}:${dirname(process.execPath)}:${process.env.PATH}`,
      },
    });
    assert.equal(result.status, 0, `${name}: ${result.stderr}`);
    return result;
  };
  run("Seed completed Playwright APT downloads");
  assert.deepEqual(await readdir(archives), []);
  await writeFile(join(cache, "one.deb"), "one");
  await writeFile(join(cache, "two with spaces.deb"), "two");
  await writeFile(join(cache, "ignore.txt"), "not a package");
  await writeFile(join(root, "outside"), "not a cached regular package");
  await symlink(join(root, "outside"), join(cache, "link.deb"));
  await mkdir(join(cache, "partial"));
  await writeFile(join(cache, "partial", "unfinished.deb"), "partial");
  run("Seed completed Playwright APT downloads");
  assert.deepEqual((await readdir(archives)).sort(), ["one.deb", "two with spaces.deb"]);
  await rm(cache, { recursive: true });
  await mkdir(cache);
  const collected = run("Collect completed Playwright APT downloads");
  assert.deepEqual((await readdir(cache)).sort(), ["one.deb", "two with spaces.deb"]);
  assert.match(collected.stdout, /Completed APT downloads:\s+2\n/);
});

test("PERF-002: APT cache uses the official immutable action and an exact image/browser/lock key", () => {
  const cache = step("Cache completed Playwright APT downloads");
  assert.match(cache, /uses: actions\/cache@caa296126883cff596d87d8935842f9db880ef25 # v5/);
  assert.match(cache, /path: \$\{\{ runner\.temp \}\}\/playwright-apt\s*$/m);
  assert.match(cache, /^          key: playwright-apt-\$\{\{ runner\.os \}\}-\$\{\{ runner\.arch \}\}-\$\{\{ steps\.apt-cache\.outputs\.image-version \}\}-\$\{\{ matrix\.browser \}\}-\$\{\{ hashFiles\('package-lock\.json'\) \}\}$/m);
  assert.doesNotMatch(cache, /restore-keys:|matrix\.project|cache-hit|if:|save-always:/);
  assert.equal((workflow.match(/uses: actions\/cache@/g) || []).length, 1);
});

test("PERF-002: runner image identity is required and retention never overrides APT security or hooks", () => {
  const prepare = step("Prepare Playwright APT download cache");
  assert.match(prepare, /id: apt-cache/);
  assert.match(prepare, /if \[\[ -z "\$\{ImageVersion:-\}" \]\]; then\n\s+echo "::error::[^"]+"\n\s+exit 1\n\s+fi/);
  assert.match(prepare, /echo "image-version=\$ImageVersion" >> "\$GITHUB_OUTPUT"/);
  assert.match(prepare, /mkdir -p "\$RUNNER_TEMP\/playwright-apt"/);
  assert.match(prepare, /printf '%s\\n' 'APT::Keep-Downloaded-Packages "true";' \| sudo tee \/etc\/apt\/apt\.conf\.d\/99-playwright-keep-downloads/);
  assert.doesNotMatch(workflow, /#clear|Post-Invoke|Pre-Invoke|AllowUnauthenticated|AllowInsecure|Trusted=yes|--allow-unauthenticated|--force-yes|dpkg\s+-i|apt-get\s+(?:clean|autoclean)/i);
});

test("PERF-002: restore, seed, unconditional validated installation and collection stay ordered", () => {
  const names = [
    "Prepare Playwright APT download cache",
    "Cache completed Playwright APT downloads",
    "Seed completed Playwright APT downloads",
    "Install the selected browser engine",
    "Collect completed Playwright APT downloads",
    "Run full desktop and mobile browser regression",
  ];
  const positions = names.map((name) => steps.indexOf(step(name)));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  const install = step("Install the selected browser engine");
  assert.match(install, /run: npx playwright install --with-deps \$\{\{ matrix\.browser \}\}\s*$/);
  for (const name of names.slice(0, -1)) {
    assert.doesNotMatch(step(name), /^\s+if:|continue-on-error:|\|\| true|cache-hit/m);
  }
  assert.equal((workflow.match(/npx playwright install/g) || []).length, 1);
});

test("PERF-001/004: only completed regular deb files are copied and cache size/count are reported", () => {
  const seed = step("Seed completed Playwright APT downloads");
  const collect = step("Collect completed Playwright APT downloads");
  assert.match(seed, /find "\$RUNNER_TEMP\/playwright-apt" -maxdepth 1 -type f -name '\*\.deb' -exec sudo cp -t \/var\/cache\/apt\/archives\/ -- \{\} \+/);
  assert.match(collect, /find \/var\/cache\/apt\/archives -maxdepth 1 -type f -name '\*\.deb' -exec cp -t "\$RUNNER_TEMP\/playwright-apt\/" -- \{\} \+/);
  assert.match(collect, /Completed APT downloads:/);
  assert.match(collect, /find "\$RUNNER_TEMP\/playwright-apt" -maxdepth 1 -type f -name '\*\.deb' -print0 \| tr -cd '\\000' \| wc -c/);
  assert.match(collect, /du -sh -- "\$RUNNER_TEMP\/playwright-apt"/);
  assert.doesNotMatch(workflow, /find\s+-L|^\s*(?:eval|source|\.)\s|bash\s+["']?\$RUNNER_TEMP|ms-playwright|\.cache\/ms-playwright/m);
});

test("PERF-002/004: setup caching leaves native checks, permissions, engines and workers intact", () => {
  assert.match(workflow, /^permissions:\n  contents: read\n\n/m);
  assert.match(workflow, /name: Browser E2E \(\$\{\{ matrix\.project \}\}\)/);
  assert.deepEqual([...workflow.matchAll(/- project: (\S+)\n\s+browser: (\S+)/g)]
    .map(([, project, browser]) => [project, browser]), [
    ["chromium", "chromium"], ["firefox", "firefox"], ["webkit", "webkit"],
    ["mobile-chromium", "chromium"], ["mobile-webkit", "webkit"],
  ]);
  assert.match(workflow, /run: npm run test:e2e:full -- --project=\$\{\{ matrix\.project \}\} --workers=2\s*$/m);
  assert.doesNotMatch(workflow, /retries|schedule:|pull_request_target|continue-on-error:/);
});
