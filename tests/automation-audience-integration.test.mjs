// Copyright (c) Microsoft Corporation. Licensed under the MIT license.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import ICAL from "ical.js";
import { audienceFixture, rebindAudienceFixture } from "./fixtures/automation/v2/guide-fixture.mjs";
import { buildPublicationSite } from "./helpers/automation-publication.mjs";
import { mapSourceCatalog } from "../scripts/automation/canonical.mjs";
import { createCatalog, calendarExport } from "../assets/js/catalog.js";
import { scopeAudience, stepInstance } from "../assets/js/audiences.js";
import { encodeGuide, decodeGuide, snapshotSession } from "../assets/js/guides.js";

const root = resolve(`test-results/audience-canonical-integration-${process.pid}`);
test.after(() => rm(root, { recursive: true, force: true }));
const json = async (path) => JSON.parse(await readFile(path, "utf8"));

async function fixture() {
  const f = audienceFixture();
  const raw = {
    format: "session-feed-v1", total: f.catalog.occurrences.length,
    items: f.catalog.occurrences.map((row) => {
      const session = f.catalog.sessions.find((item) => item.id === row.sessionId);
      return {
        sessionKey: session.id, occurrenceKey: row.id, title: session.title,
        sessionCode: session.code, abstract: session.description, sessionUrl: session.officialUrl,
        startsAt: row.start, endsAt: row.end, status: row.status, attendance: row.attendance,
      };
    }),
  };
  f.catalog = mapSourceCatalog(raw, { event: f.catalog.event, provenance: f.catalog.provenance }).catalog;
  f.catalog.event.countryCode = "SG";
  f.catalog.event.city = "Synthetic fixture city";
  f.catalog.event.eventGroupId = "synthetic-campaign-2027";
  f.catalog.eventGroup = {
    id: "synthetic-campaign-2027", name: "Synthetic builder campaign", edition: "Synthetic 2027",
    officialUrl: "https://example.microsoft.com/builders", type: "tour",
  };
  f.catalog.occurrences.push({
    ...structuredClone(f.catalog.occurrences[0]), id: "earlier-repeat",
    start: "2027-03-14T08:00:00Z", end: "2027-03-14T09:00:00Z",
  });
  f.audienceRegistry = await json("data/audiences.json");
  return rebindAudienceFixture(f);
}

test("A1..A7: raw mapping -> reviewed canonical v2 -> Hugo audience/event/API -> exact calendar/share facts", async () => {
  for (const [label, prefix] of [["root", ""], ["prefix", "/repo"]]) {
    const f = await fixture();
    const { out } = await buildPublicationSite(`${root}/${label}`, { prefix, input: f });
    const id = f.catalog.event.id;
    const assets = await readdir(`${out}/data/events/${id}`);
    const payload = await json(`${out}/data/events/${id}/${assets.find((name) => /^catalog\..*\.json$/.test(name))}`);
    assert.equal(payload.event.countryCode, "SG", "Non-US location is descriptive, not an admission gate.");
    assert.equal(payload.event.eventGroupName, "Synthetic builder campaign");
    const model = createCatalog(scopeAudience(payload, "startup"));
    assert.equal(model.paths.length, 1);
    assert.equal(model.paths[0].steps[0].occurrenceId, "occurrence-1");
    const chosen = model.paths[0].steps.map((step) => stepInstance(model, step));
    assert.deepEqual(chosen.map((row) => row.id), ["occurrence-1", "occurrence-2"]);
    const calendar = new ICAL.Component(ICAL.parse(calendarExport(chosen,
      new Date("2026-12-08T15:00:00Z"), "Synthetic v2 guide", model.event)));
    const events = calendar.getAllSubcomponents("vevent");
    assert.equal(events.length, 2);
    assert.equal(events[0].getFirstPropertyValue("dtstart").toJSDate().toISOString(), "2027-03-14T09:30:00.000Z");
    assert.equal(events[0].getFirstPropertyValue("uid"), `${id}:occurrence-1@ms-events-guide`);
    assert.equal(events[0].getFirstSubcomponent("valarm").getFirstPropertyValue("trigger").toSeconds(), -900);
    assert.equal(events[1].getFirstPropertyValue("url"), f.catalog.event.catalogUrl);
    const snapshot = {
      version: 2, eventId: id, title: "Synthetic immutable guide", summary: "Not real model output.",
      steps: chosen.map((row) => ({ session: snapshotSession(row), note: "" })),
    };
    assert.deepEqual(await decodeGuide(await encodeGuide(snapshot)), snapshot);
    const page = await readFile(`${out}/startups/${id}/index.html`, "utf8");
    assert.match(page, /data-guide-audience="startup"/);
    assert.ok(page.includes(`${prefix}/events/${id}/`));
    await assert.rejects(readFile(`${out}/digital-natives/${id}/index.html`), /ENOENT/);
    const guides = await json(`${out}/api/v1/events/${id}/guides.json`);
    assert.ok(JSON.stringify(guides).includes("occurrence-1"));
    await assert.rejects(readFile(`${out}/events/${id}/catalog.json`), /ENOENT/);
    await assert.rejects(readFile(`${out}/events/${id}/guides.json`), /ENOENT/);
    assert.ok(!JSON.stringify(payload).includes("approvedBy"));
  }
});

test("A1/A3/A4: offline CLIs expose assessment, preparation and bound validation without writes or inference", async () => {
  const f = await fixture();
  const dir = `${root}/commands`;
  await buildPublicationSite(dir, { input: f });
  const inputs = {
    catalog: f.catalog, audiences: f.audienceRegistry, config: f.config, assessment: f.assessment,
    proposal: f.proposal, evaluation: f.evaluation, approval: f.approval, task: f.authorizedTask,
  };
  for (const [name, value] of Object.entries(inputs)) await writeFile(`${dir}/${name}.json`, JSON.stringify(value));
  const file = (name) => `${dir}/${name}.json`;
  const commands = [
    ["assess.mjs", "prepare", file("catalog"), file("audiences"), file("config")],
    ["assess.mjs", "validate", file("catalog"), file("audiences"), file("assessment")],
    ["generate.mjs", "prepare", file("catalog"), file("config"), file("audiences"), file("assessment")],
    ["generate.mjs", "evaluate", file("catalog"), file("proposal"), file("evaluation")],
    ["validate.mjs", "catalog", file("catalog")],
    ["validate.mjs", "audiences", file("audiences")],
    ["validate.mjs", "guides", file("proposal"), file("catalog"), file("task")],
    ["prepare.mjs", file("catalog"), file("proposal"), file("evaluation"), file("approval"), file("task")],
  ];
  for (const [script, ...args] of commands) {
    const result = spawnSync(process.execPath, [`scripts/automation/${script}`, ...args], { encoding: "utf8" });
    assert.equal(result.status, 0, `${script}: ${result.stderr}`);
    assert.doesNotThrow(() => JSON.parse(result.stdout));
  }
  const invalid = spawnSync(process.execPath, ["scripts/automation/validate.mjs",
    "guides", file("proposal"), file("catalog")], { encoding: "utf8" });
  assert.notEqual(invalid.status, 0);
  assert.equal(invalid.stdout, "");
  for (const [name, value] of Object.entries(inputs)) assert.deepEqual(await json(file(name)), value);
});
