import { expect } from "./helpers.mjs";

const palette = {
  light: {
    surface: "rgb(255, 255, 255)", border: "rgb(222, 222, 222)",
    strong: "rgb(145, 145, 145)", accent: "rgb(177, 31, 75)", foreground: "rgb(255, 255, 255)",
  },
  dark: {
    surface: "rgb(41, 41, 41)", border: "rgb(71, 71, 71)",
    strong: "rgb(95, 95, 95)", accent: "rgb(253, 142, 161)", foreground: "rgb(26, 26, 26)",
  },
};

async function styles(locator, expected) {
  for (const [property, value] of Object.entries(expected)) {
    await expect(locator).toHaveCSS(property, value);
  }
}

async function card(locator, theme, padding, interactive = false) {
  await styles(locator, {
    "background-color": palette[theme].surface,
    "border-top-color": palette[theme][interactive ? "strong" : "border"],
    "border-top-width": "1px", "border-top-style": "solid",
    "border-top-left-radius": "4px", "border-top-right-radius": "16px",
    "border-bottom-left-radius": "16px", "border-bottom-right-radius": "16px",
    padding,
  });
}

export async function assertDirectoryComponents(page, theme, width) {
  await page.mouse.move(0, 0);
  await card(page.locator(".event-card").first(), theme, width <= 600 ? "20px" : "24px", true);
  await expect(page.locator("body")).toHaveCSS("font-family", /^"Segoe UI"/i);
  await styles(page.locator(".event-card h3").first(), {
    "font-size": width <= 600 ? "22px" : "26px", "font-weight": "500",
  });
  await styles(page.locator("#theme-toggle"), { "border-radius": "50%", "min-height": "40px" });
}

export async function assertEventComponents(page, theme, width) {
  await page.mouse.move(0, 0);
  await card(page.locator(".journey-entry").first(), theme,
    width <= 800 ? "16px" : width <= 1100 ? "20px" : "24px", true);
  await styles(page.locator(".journey-entry h2").first(), {
    "font-size": width <= 600 ? "23px" : width <= 800 ? "22px" : width <= 1100 ? "24px" : "28px",
    "font-weight": "600",
  });
  await card(page.locator("#event-registration-notice"), theme, width <= 600 ? "20px" : "24px");
  await styles(page.locator("#event-registration-link"), {
    "background-color": palette[theme].accent, color: palette[theme].foreground,
    "border-radius": "10px", "min-height": "40px", "font-weight": "600",
    "font-size": width <= 600 ? "12px" : "13px",
  });
  await styles(page.locator(".registration-notice-action .button"), {
    "background-color": palette[theme].surface, "border-radius": "10px",
    "min-height": "44px", "font-size": "13px", "font-weight": "600",
  });
  await styles(page.locator("#event-registration-heading"), { "font-size": "22px", "font-weight": "600" });
  await expect(page.locator("#event-registration-note")).toHaveCSS("font-size", "14px");
  await expect(page.locator("#event-registration-destination")).toHaveCSS("font-size", "11px");
  await styles(page.locator("#event-registration-notice .eyebrow"), {
    "font-family": /^"Cascadia Code"/i, "font-size": "10px", "font-weight": "600",
    color: palette[theme].accent,
  });
}

export async function assertKeyboardFocus(locator, theme) {
  await expect(locator).toBeFocused();
  await styles(locator, {
    "outline-style": "solid", "outline-width": "3px", "outline-offset": "4px",
    "outline-color": palette[theme].accent,
  });
}
