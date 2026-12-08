import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import ICAL from "ical.js";
import { buildPublicationSite } from "./helpers/automation-publication.mjs";
import { createCatalog, calendarExport, preferredInstance } from "../assets/js/catalog.js";
import { snapshotSession, encodeGuide, decodeGuide } from "../assets/js/guides.js";

const root = resolve(`test-results/automation-enriched-build-${process.pid}`);
const json = async (path) => JSON.parse(await readFile(path, "utf8"));
test.after(() => rm(root, { recursive: true, force: true }));

test("P5/P6: an attested synthetic bundle preserves facts through Hugo, browser models, shares and API", async () => {
  for (const [label, prefix] of [["root", ""], ["prefix", "/repo"]]) {
    const { out, input, bundle } = await buildPublicationSite(`${root}/${label}`, {
      prefix,
      change: ({ catalog }) => { catalog.event.summary = ` ${catalog.event.summary}\n`; },
    });
    const id = bundle.eventId;
    const assets = await readdir(`${out}/data/events/${id}`);
    const payload = await json(`${out}/data/events/${id}/${assets.find((name) => /^catalog\..*\.json$/.test(name))}`);
    const model = createCatalog(payload);
    assert.deepEqual(model.provenance, input.catalog.provenance);
    assert.equal(model.event.officialUrl, input.catalog.event.officialUrl);
    assert.equal(model.event.summary, input.catalog.event.summary);
    assert.equal(model.instanceById.size, 5);
    assert.equal(preferredInstance(model.byCode.get("DEV101").instances).id, "occurrence-1");
    for (const source of input.catalog.instances) {
      const actual = model.instanceById.get(source.id);
      for (const field of ["officialUrl", "status", "attendance"]) assert.deepEqual(actual[field], source[field]);
      assert.equal(actual.start, source.start ?? "");
      assert.equal(actual.end, source.end ?? "");
    }
    const first = model.instanceById.get("occurrence-1");
    const snapshot = snapshotSession(first);
    assert.ok(Object.isFrozen(snapshot.attendance.liveOnline.evidence));
    const guide = { version: 2, eventId: id, title: "Synthetic share", summary: "Not real model recommendations", steps: [{ session: snapshot, note: "" }] };
    const shared = await decodeGuide(await encodeGuide(guide));
    assert.deepEqual(shared.steps[0].session.attendance, first.attendance);
    assert.equal(shared.steps[0].session.officialUrl, first.officialUrl);
    const calendar = new ICAL.Component(ICAL.parse(calendarExport([...model.instanceById.values()], new Date("2026-12-04T18:00:00Z"), "Synthetic fixture", model.event)));
    const events = calendar.getAllSubcomponents("vevent");
    assert.equal(events.length, 2, "canceled and unscheduled rows do not become active calendar entries");
    for (const event of events) {
      assert.equal(event.getFirstPropertyValue("url"), first.officialUrl);
      assert.equal(event.getFirstSubcomponent("valarm").getFirstPropertyValue("trigger").toSeconds(), -900);
    }
    const manifest = await json(`${out}/api/v1/events.json`);
    const event = manifest.events.find((entry) => entry.id === id);
    assert.equal(event.officialUrl, input.catalog.event.officialUrl);
    assert.deepEqual(event.freshness, {
      sourceUpdatedAt: input.catalog.provenance.sourceUpdatedAt,
      retrievedAt: input.catalog.provenance.retrievedAt,
    });
    const index = await json(`${out}${event.sessionsUrl.slice(prefix.length)}`);
    assert.equal(index.total, 3);
    assert.equal(index.occurrenceCount, 5);
    for (const session of index.sessions) {
      const detail = await json(`${out}${session.detailUrl.slice(prefix.length)}`);
      for (const occurrence of detail.occurrences) {
        const source = input.catalog.instances.find((row) => row.id === occurrence.id);
        for (const field of ["attendance", "officialUrl", "status"]) assert.deepEqual(occurrence[field], source[field]);
      }
    }
    const html = await readFile(`${out}/events/${id}/index.html`, "utf8");
    assert.match(html, /id="source-provenance"/);
    assert.ok(html.includes(input.catalog.provenance.retrievedAt));
    assert.match(html, /Official event website/);
    await assert.rejects(readFile(`${out}/events/${id}/catalog.json`), /ENOENT/);
    await assert.rejects(readFile(`${out}/events/${id}/guides.json`), /ENOENT/);
    assert.ok(!JSON.stringify(payload).includes("approvedBy"));
  }
});

test("P5: malformed source evidence or snapshot/frontmatter mismatch fails the enriched build", async () => {
  for (const [label, change, error] of [
    ["proof", (source) => { source.instances[0].attendance.liveOnline.evidence = null; }, /requires source evidence/],
    ["time", (source) => { source.instances[0].end = null; }, /both be null or both set/],
    ["event", (source) => { source.event.name = "Different edition metadata"; }, /must match event front matter/],
    ["url", (source) => { source.instances[0].officialUrl = "javascript:alert(1)"; }, /absolute HTTPS/],
    ["adapter-type", (source) => { source.provenance.adapter.id = 123; }, /adapter.id must be a string slug/],
    ["adapter-bound", (source) => { source.provenance.adapter.id = "a".repeat(81); }, /adapter.id must be a string slug/],
  ]) {
    await buildPublicationSite(`${root}/${label}`, {
      expectedError: error,
      mutate: async ({ dir, bundle }) => {
        const path = `${dir}/content/events/${bundle.eventId}/catalog.json`;
        const source = await json(path);
        change(source);
        await writeFile(path, JSON.stringify(source));
      },
    });
  }
});
