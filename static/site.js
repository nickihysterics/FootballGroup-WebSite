import { resolveMatchState } from "./matchState.js";
import { loadPagePayload } from "./payloadCache.js";

const menu = document.querySelector("#menu");
const language = document.querySelector("#language");
const positions = { GK: "Goalkeeper", DF: "Defender", MF: "Midfielder", FW: "Forward" };
const matches = Array.from(document.querySelectorAll(".match"));
const english = () => document.documentElement.lang === "en";

for (const link of document.querySelectorAll("nav a")) {
  if (link.pathname === location.pathname || (link.pathname !== "/" && location.pathname.startsWith(link.pathname))) {
    link.setAttribute("aria-current", "page");
  }
}

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  const names = english() ? ["Open menu", "Close menu"] : ["Открыть меню", "Закрыть меню"];
  menu.setAttribute("aria-label", names[Number(open)]);
  menu.textContent = open ? "×" : "☰";
}
menu.hidden = false;
menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menu.focus();
  }
});

for (const node of document.querySelectorAll("[data-position]")) {
  node.dataset.en = positions[node.dataset.position] || node.textContent;
}

const fixtures = document.querySelector("#fixtures");
const filters = document.querySelector(".filters");
const cup = document.querySelector("#cup");
const month = document.querySelector("#month");
const status = document.querySelector("#status");
function updateResults() {
  if (!fixtures) return;
  let count = 0;
  for (const row of matches) {
    const data = row.dataset;
    row.hidden = !!((cup.value && cup.value !== data.cup) ||
      (status.value && status.value !== data.state) ||
      (month.value && !data.kickoff.startsWith(month.value)));
    if (!row.hidden) count++;
  }
  document.querySelector("#empty").hidden = count > 0;
  filters.querySelector("output").textContent = (english() ? "Matches: " : "Матчей: ") + count;
}

for (const row of matches) {
  const data = row.dataset;
  data.state = resolveMatchState({status: data.status, result_label: data.score}, new Date(data.kickoff));
  const score = row.querySelector(".score");
  if (data.state !== "finished") {
    const labels = { archived: ["Архив", "Archive"], live: ["В игре", "Live"], upcoming: ["По расписанию", "Scheduled"] };
    const result = data.score === "vs" ? "" : " · " + data.score;
    [score.textContent, score.dataset.en] = labels[data.state].map(label => label + result);
  }
}
if (fixtures) {
  filters.hidden = false;
  for (const row of matches) {
    const value = row.dataset.cup;
    if (value && !Array.from(cup.options).some(item => item.value === value)) {
      const option = new Option(value, value);
      option.dataset.en = row.querySelector("small").dataset.en;
      cup.add(option);
    }
  }
  const months = new Set(matches.map(row => row.dataset.kickoff.slice(0, 7)));
  for (const value of Array.from(months).sort().reverse()) month.add(new Option(value, value));
  filters.addEventListener("change", updateResults);
  document.querySelector("#reset").addEventListener("click", () => {
    for (const field of [cup, month, status]) field.value = "";
    updateResults();
  });
}

function translate(lang) {
  document.documentElement.lang = lang;
  for (const node of document.querySelectorAll("[data-en]")) {
    node.dataset.ru ??= node.textContent;
    node.textContent = english() && node.dataset.en ? node.dataset.en : node.dataset.ru;
  }
  for (const time of document.querySelectorAll("time")) {
    time.dataset.ru ??= time.textContent;
    const [date, clock] = time.dateTime.split("T");
    const label = new Date(date).toLocaleDateString("en-GB", {dateStyle:"long", timeZone:"UTC"});
    time.textContent = english() ? label + (time.closest(".match") ? " · " + clock.slice(0,5) : "") : time.dataset.ru;
  }
  document.title = document.querySelector("h1").textContent + " | FootballGroup";
  language.textContent = english() ? "RU" : "EN";
  language.setAttribute("aria-label", english() ? "Switch language to Russian" : "Переключить язык на английский");
  setMenu(false);
  updateResults();
}
language.hidden = false;
const languageKey = "gazprom-public-language";
function preferredLanguage() {
  try {
    return localStorage.getItem(languageKey) === "en" ? "en" : "ru";
  } catch (error) {
    if (error.name !== "SecurityError") throw error;
    return document.documentElement.lang;
  }
}
translate(preferredLanguage());
language.addEventListener("click", () => {
  translate(english() ? "ru" : "en");
  try {
    localStorage.setItem(languageKey, document.documentElement.lang);
  } catch (error) {
    if (!["SecurityError", "QuotaExceededError"].includes(error.name)) throw error;
    language.title = english() ? "Language applies to this page only" : "Язык выбран только для этой страницы";
  }
});

const refresh = document.querySelector("#refresh");
if (refresh) {
  refresh.addEventListener("click", async () => {
    const message = document.querySelector("#refresh-result");
    refresh.disabled = true;
    try {
      const payload = await loadPagePayload({apiPath: "/api/matches/"}, {refresh: true});
      if (!Array.isArray(payload?.matches) || !payload.matches.every(item =>
        typeof item?.kickoff_iso === "string" && typeof item.status === "string" &&
        typeof item.result_label === "string"
      )) throw new TypeError("Invalid match list");
      const changed = payload.matches.length !== matches.length || payload.matches.some((item, index) => {
        const data = matches[index].dataset;
        return item.kickoff_iso !== data.kickoff || item.status !== data.status || item.result_label !== data.score;
      });
      if (changed) location.reload();
      else message.textContent = english() ? "No score changes" : "Счёт не изменился";
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      message.textContent = english() ? "Scores unavailable. Try again." : "Не удалось проверить счёт. Повторите попытку.";
    } finally {
      refresh.disabled = false;
    }
  });
}
