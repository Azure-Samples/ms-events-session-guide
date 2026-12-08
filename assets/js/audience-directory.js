import { recommendationStatus, RECOMMENDATION_LABELS, watchRecommendations } from "./audiences.js";
import { preserveThemeForSiteLinks } from "./events.js";

const cards = [...document.querySelectorAll("[data-recommendation]")].map((card) => ({
  card, occurrences: JSON.parse(card.dataset.recommendation),
}));
watchRecommendations(cards.flatMap(({ occurrences }) => occurrences), (now) => {
  let active = 0;
  for (const { card, occurrences } of cards) {
    const status = recommendationStatus(occurrences, now);
    card.hidden = !["upcoming", "ongoing"].includes(status);
    card.querySelector("[data-recommendation-status]").textContent = RECOMMENDATION_LABELS[status];
    if (!card.hidden) active++;
  }
  document.getElementById("audience-empty").hidden = active > 0;
});
preserveThemeForSiteLinks(document.body, location);
const theme = document.getElementById("theme-toggle");
const themeLabel = () => theme.setAttribute("aria-label",
  `Switch to ${document.documentElement.dataset.theme === "dark" ? "light" : "dark"} theme`);
themeLabel();
theme.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  const url = new URL(location.href);
  url.searchParams.set("scoutTheme", next);
  history.replaceState(history.state, "", url);
  preserveThemeForSiteLinks(document.body, location);
  themeLabel();
});
