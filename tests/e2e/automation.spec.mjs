import { readFile } from "node:fs/promises";
import { test, expect, ready, findSession, captureCalendar, recipientContext } from "./helpers.mjs";

let original;
let updated;

test.beforeAll(async ({}, testInfo) => {
  const tier = testInfo.config.metadata.tier === "smoke" ? "e2e-smoke" : "e2e";
  ({ original, updated } = JSON.parse(await readFile(`test-results/${tier}-publication.json`, "utf8")));
});

test("E2E-091 reviewed enriched bundle renders evidence and downloads exact calendar facts @smoke", async ({ page }, testInfo) => {
  const { event, first } = original;
  await testInfo.attach("synthetic-publication-bindings", {
    body: JSON.stringify(original.bindings), contentType: "application/json",
  });
  await page.goto(`${original.prefix}/events/${event.id}/`);
  await ready(page);
  await expect(page.locator("#source-provenance")).toContainText(original.retrievedAt);
  const session = await findSession(page, "DEV101");
  await session.getByRole("button", { name: "Session brief", exact: true }).click();
  const row = page.locator("#session-dialog .occurrence").filter({ hasText: "Schedule: Scheduled" }).first();
  await expect(row).toContainText("Live online: Yes");
  await expect(row).toContainText("Onsite: No");
  await expect(row).toContainText("Recording: No");
  await expect(row.getByRole("link", { name: "Open official session", exact: true })).toHaveAttribute("href", first.officialUrl);
  await expect(row.getByRole("link", { name: "Open official session", exact: true })).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.locator("#session-dialog .dialog-description")).toContainText("<b>Not executable HTML.</b>");
  await expect(page.locator("#session-dialog .dialog-description b")).toHaveCount(0);
  await captureCalendar(page, row.getByRole("button", { name: /^Download calendar event/ }), [first], testInfo, {
    event, artifact: "enriched-direct-session",
  });
  await page.locator("#close-dialog").click();
  await captureCalendar(page, page.locator("#export-path"), [first], testInfo, {
    event, artifact: "enriched-guide-skips-canceled-repeat",
  });
  const canceled = await findSession(page, "CAN01");
  await expect(canceled.getByRole("button", { name: "Save CAN01", exact: true })).toBeDisabled();
  await expect(canceled).toContainText("Calendar unavailable: session canceled");
  await canceled.getByRole("button", { name: "Session brief", exact: true }).click();
  await expect(page.locator("#session-dialog")).toContainText("Schedule: Canceled");
  await expect(page.locator("#session-dialog").getByRole("button", { name: /^Download calendar event/ })).toHaveCount(0);
});

test("E2E-092 enriched shared snapshots retain exact links and evidence after source changes", async ({ page, browser }, testInfo) => {
  const { event, first } = original;
  await page.goto(`${original.prefix}/events/${event.id}/`);
  await ready(page);
  const session = await findSession(page, "DEV101");
  await session.getByRole("button", { name: "Add DEV101 to custom guide", exact: true }).click();
  await page.locator("#guide-title").fill("Enriched immutable fixture");
  await page.locator("#share-guide").click();
  await expect(page.locator("#share-result")).toBeVisible();
  const url = await page.locator("#share-url").inputValue();
  expect(new URL(url).pathname).toBe(`${original.prefix}/events/${event.id}/`);
  await recipientContext(browser, testInfo, async (recipient) => {
    const changedUrl = new URL(url);
    changedUrl.pathname = `${updated.prefix}/events/${event.id}/`;
    await recipient.goto(changedUrl.href);
    await ready(recipient);
    await expect(recipient.locator("#shared-guide")).toBeVisible();
    const current = await findSession(recipient, "DEV101");
    await current.getByRole("button", { name: "Session brief", exact: true }).click();
    await expect(recipient.locator("#session-dialog")).toContainText("Live online: No");
    await expect(recipient.locator("#session-dialog").getByRole("link", { name: "Open official session", exact: true }).first())
      .toHaveAttribute("href", updated.first.officialUrl);
    await recipient.locator("#close-dialog").click();
    await recipient.locator("#shared-guide-steps").getByRole("button", { name: first.title, exact: true }).click();
    const dialog = recipient.locator("#session-dialog");
    await expect(dialog).toContainText("Saved snapshot");
    await expect(dialog).toContainText("Live online: Yes");
    await expect(dialog.getByRole("link", { name: "Open official session", exact: true })).toHaveAttribute("href", first.officialUrl);
    await recipient.locator("#close-dialog").click();
    await captureCalendar(recipient, recipient.locator("#export-shared-guide"), [first], testInfo, {
      event, artifact: "enriched-frozen-shared",
    });
  });
});
