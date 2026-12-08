import { test, expect, waitAgenda, captureCalendar, FACTS } from "./helpers.mjs";

test("E2E-093 audience navigation scopes recommendations and shares the event agenda", { tag: ["@smoke"] }, async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date("2026-11-10T12:00:00Z"));
  await page.route("**/data/events/contoso-dev-days-2026/catalog.*.json", async (route) => {
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    const payload = await response.json();
    expect(payload.instances.filter(({ id }) => id === "S100-b")).toHaveLength(1);
    const step = payload.guide.paths.find(({ id }) => id === "launch").steps.find(({ code }) => code === "DEV100");
    step.occurrenceId = "S100-b";
    await route.fulfill({ response, json: payload });
  });
  await page.goto("/");
  await expect(page.locator("#event-list")).toBeVisible();
  await expect(page.locator('[data-audience-id="startup"] [data-audience-count]')).toHaveText("1 event");
  await expect(page.locator('[data-audience-id="digital-native"] [data-audience-count]')).toHaveText("No upcoming events");
  await page.locator("#audiences").getByRole("link", { name: "Startups", exact: true }).click();
  await expect(page).toHaveURL(/\/startups\/$/);
  await expect(page.locator("main")).toContainText("Events and sessions recommended for you.");
  await expect(page.locator("main")).not.toContainText(/Without JavaScript|With JavaScript|Reviewed learning paths|Built \d{4}-/);
  await page.getByRole("link", { name: "Contoso Dev Days 2026 (fixture)", exact: true }).click();
  await expect(page).toHaveURL(/\/startups\/contoso-dev-days-2026\/$/);
  await expect(page.locator("#app-content")).toBeVisible();
  await expect(page.locator("#path-options button")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Nonprofit", exact: true })).toHaveCount(0);
  await page.locator("#save-path").click();
  await waitAgenda(page, ["S100-b", "S200-a", "S300-a"]);
  await captureCalendar(page, page.locator("#export-path"), [FACTS.C1b, FACTS.C2, FACTS.C3], testInfo, {
    name: "Launch fast", artifact: "audience-pinned-path",
  });
  await page.getByRole("link", { name: "Full event guide and catalog" }).click();
  await expect(page.locator("#app-content")).toBeVisible();
  await expect(page.locator("#nav-saved-count")).toHaveText("3");
  await expect(page.getByRole("button", { name: "Nonprofit", exact: true })).toBeVisible();
});

test("E2E-094 audience cards age on an open prefix page and recover on resume without deleting archives", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-13T16:59:00Z") });
  await page.goto("/repo/");
  const count = page.locator('[data-audience-id="startup"] [data-audience-count]');
  await expect(count).toHaveText("1 event");
  await page.clock.fastForward(60_000);
  await expect(count).toHaveText("No upcoming events");
  await page.clock.setSystemTime(new Date("2026-11-13T16:59:00Z"));
  await page.evaluate(() => dispatchEvent(new Event("pageshow")));
  await expect(count).toHaveText("1 event");
  await page.clock.setSystemTime(new Date("2026-11-13T18:00:00Z"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(count).toHaveText("No upcoming events");
  await page.clock.setSystemTime(new Date("2026-11-13T16:59:00Z"));
  await page.goto("/repo/startups/");
  const card = page.locator("[data-recommendation]").filter({ hasText: "Contoso Dev Days" });
  await expect(card).toBeVisible();
  await expect(card.locator("[data-recommendation-status]")).toHaveText("In progress");
  await page.clock.fastForward(60_000);
  await expect(card).toBeHidden();
  await expect(page.locator("#audience-empty")).toBeVisible();
  await page.clock.setSystemTime(new Date("2026-11-13T16:59:00Z"));
  await page.evaluate(() => dispatchEvent(new Event("pageshow")));
  await expect(card).toBeVisible();
  await page.clock.setSystemTime(new Date("2026-11-13T18:00:00Z"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(card).toBeHidden();
  await page.goto("/repo/startups/contoso-dev-days-2026/");
  await expect(page.locator("#app-content")).toBeVisible();
  await expect(page.locator("#recommendation-lifecycle")).toContainText("Event ended");
  await expect(page.locator("#save-path")).toBeEnabled();
});
