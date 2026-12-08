import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

function rule(css, selector) {
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `Missing shared rule: ${selector}`);
  return css.slice(start + selector.length + 2, css.indexOf("}", start));
}

test("shared UI primitives load before composition and branding", async () => {
  const head = await source("layouts/partials/head.html");
  const paths = ["css/components.css", "css/main.css", "css/devex.css"];
  const positions = paths.map((path) => head.indexOf(`"${path}"`));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual([...positions].sort((a, b) => a - b), positions);
});

test("component tokens preserve approved geometry and reuse the theme palette", async () => {
  const css = await source("assets/css/components.css");
  assert.match(css, /--ui-card-radius: 4px 16px 16px 16px;/);
  assert.match(css, /--ui-control-height: 44px;/);
  assert.match(css, /--ui-control-compact-height: 40px;/);
  for (const [step, size] of [[1, 4], [2, 8], [3, 12], [4, 16], [5, 20], [6, 24], [8, 32]]) {
    assert.ok(css.includes(`--ui-space-${step}: ${size}px;`));
  }
  assert.doesNotMatch(css, /--cp-[\w-]+\s*:/, "The theme partial owns color definitions");
  assert.doesNotMatch(css, /#[\da-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\(/i,
    "Primitives must use the existing theme colors");
});

test("cards share a real primitive rather than duplicate visual declarations", async () => {
  const [css, main, markup] = await Promise.all([
    source("assets/css/components.css"), source("assets/css/main.css"),
    source("layouts/partials/events/registration-notice.html"),
  ]);
  const shared = rule(css, ".ui-card, .journey-entry, .event-card, .event-registration-notice");
  for (const property of ["padding: var(--ui-space-6)", "border: 1px solid var(--cp-border)",
    "border-radius: var(--ui-card-radius)", "background: var(--cp-surface)"]) {
    assert.ok(shared.includes(property), `Missing shared card property: ${property}`);
  }
  for (const selector of [".journey-entry", ".event-card", ".event-registration-notice"]) {
    assert.doesNotMatch(rule(main, selector), /(?:^|;)\s*(?:padding|background|border|border-radius)\s*:/,
      `${selector} composition must not duplicate the card primitive`);
  }
  assert.doesNotMatch(main, /\.(?:journey-entry|event-card|event-registration-notice) \{[^}]*border-radius:/,
    "Responsive layout must not override shared card geometry");
  assert.match(markup, /class="container ui-card event-registration-notice"/);
  assert.doesNotMatch(markup, /class="notice\b/, "Standalone content is not an alert strip");
});

test("action and label defaults have one shared implementation", async () => {
  const [css, main, brand] = await Promise.all([
    source("assets/css/components.css"), source("assets/css/main.css"), source("assets/css/devex.css"),
  ]);
  for (const selector of [".button", ".button-primary", ".icon-button", ".text-link", ".eyebrow"]) {
    rule(css, selector);
    assert.equal(main.split("\n").some((line) => line.trimStart().startsWith(`${selector} {`)),
      false, `${selector} defaults belong in components.css`);
    assert.equal(brand.split("\n").some((line) => line.trimStart().startsWith(`${selector} {`)),
      false, `${selector} defaults are not a brand override`);
  }
  assert.match(rule(css, ".eyebrow"), /var\(--ui-font-mono\)/);
  assert.match(main, /font-family: var\(--ui-font-body\)/);
  assert.match(main, /:focus-visible \{ outline: 3px solid var\(--cp-accent\); outline-offset: 4px;/);
});

test("the component contract is discoverable for contributors and agents", async () => {
  const [readme, design] = await Promise.all([source("README.md"), source("docs/design.md")]);
  assert.match(readme, /docs\/design\.md#ui-component-contract/);
  assert.match(design, /^## UI component contract$/m);
  assert.match(design, /human- and agent-authored UI changes/);
  for (const primitive of [".ui-card", ".button-primary", ".icon-button", ".text-link", ".eyebrow"]) {
    assert.ok(design.includes(`\`${primitive}\``), `Document ${primitive} before extending it`);
  }
});
