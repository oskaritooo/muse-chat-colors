// Zadania na stronie Muse:
// 1) znaleźć nazwę bieżącego czatu (aktywna pozycja w sidebarze albo
//    nagłówek) i wysłać ją do background.js — tytuł karty Muse bywa
//    ogólny („Czat — Muse”), więc po samym tytule czatu nie widać,
// 2) narysować pasek i plakietkę w kolorze, który background przypisał
//    temu czatowi (zasada z konfiguracji albo wylosowany i zapamiętany).

const COLOR_HEX = {
  grey: "#9e9e9e", blue: "#3b82f6", red: "#ef4444", yellow: "#eab308",
  green: "#22c55e", purple: "#a855f7", pink: "#ec4899",
  cyan: "#06b6d4", orange: "#f97316"
};
const GENERIC = ["", "muse", "czat — muse", "czat - muse", "muse — czat", "nowy czat"];

function findChatName() {
  const candidates = [];
  const active = document.querySelector(
    '[aria-current="page"], [aria-current="true"], [data-active="true"]'
  );
  if (active) candidates.push(active.textContent);
  const h = document.querySelector("header h1, main h1, h1");
  if (h) candidates.push(h.textContent);
  candidates.push(document.title);
  for (const c of candidates) {
    const name = (c || "").replace(/\s+/g, " ").trim();
    if (name && !GENERIC.includes(name.toLowerCase()) && name.length <= 80) {
      return name;
    }
  }
  return "";
}

let lastSent = "";
function reportChat() {
  const name = findChatName();
  const key = location.pathname + "|" + name;
  if (key === lastSent) return;
  lastSent = key;
  try {
    chrome.runtime.sendMessage({ type: "chatInfo", name });
  } catch (e) { /* background mógł się przeładować */ }
}

let shownLabel = null;
function drawBanner(label, color) {
  // Tylko pasek u góry. Plakietki z nazwą nie rysujemy — zasłaniała
  // przyciski, a nazwę i tak widać w sidebarze przy kropce.
  const oldPill = document.getElementById("muse-chat-color-pill");
  if (oldPill) oldPill.remove();
  shownLabel = label;
  let bar = document.getElementById("muse-chat-color-bar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "muse-chat-color-bar";
    document.documentElement.appendChild(bar);
  }
  bar.style.background = COLOR_HEX[color] || COLOR_HEX.grey;
}

try {
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "museAssignment") {
      drawBanner(msg.label, msg.color);
    }
  });
} catch (e) { /* brak runtime — trudno, bez plakietki */ }

// Kropki przy czatach w sidebarze Muse: kolor każdego czatu obok jego
// nazwy na liście, żeby było widać podział bez wchodzenia w czat.
let DOT_RULES = MUSE_DEFAULT_RULES;
let DOT_ASSIGNMENTS = {};
museLoadRules().then((r) => { DOT_RULES = r; paintDots(); });
try {
  chrome.storage.local.get("museAssignments", (d) => {
    DOT_ASSIGNMENTS = (d && d.museAssignments) || {};
    paintDots();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.museAssignments) {
      DOT_ASSIGNMENTS = changes.museAssignments.newValue || {};
      paintDots();
    }
    if (area === "local" && changes.museRules) {
      DOT_RULES = changes.museRules.newValue || MUSE_DEFAULT_RULES;
      paintDots();
    }
  });
} catch (e) { /* bez storage kropki tylko z zasad i znanych czatów */ }

function dotColorFor(anchor) {
  const href = anchor.getAttribute("href") || "";
  const known = museKnownChat(href);
  if (known) return known.color;
  const text = (anchor.textContent || "").replace(/\s+/g, " ").trim();
  const rule = museMatchRule(DOT_RULES, text);
  if (rule !== MUSE_DEFAULT) return rule.color;
  let path = href;
  try { path = new URL(href, location.origin).pathname; } catch (_) {}
  const assigned = DOT_ASSIGNMENTS[path];
  if (assigned) return assigned.color;
  return null;
}

let paintingDots = false;
let lastDotScan = 0;
function paintDots() {
  if (paintingDots) return;
  const now = Date.now();
  if (now - lastDotScan < 700) return;
  lastDotScan = now;
  paintingDots = true;
  try {
    // 1) Linki z adresem wątku, jeśli sidebar je ma.
    document.querySelectorAll('a[href*="/thread/"], a[href*="/chat/"]').forEach((a) => {
      if (a.querySelector(".muse-chat-dot")) return;
      const color = dotColorFor(a);
      if (!color) return;
      const dot = document.createElement("span");
      dot.className = "muse-chat-dot";
      dot.style.background = COLOR_HEX[color] || COLOR_HEX.grey;
      a.insertBefore(dot, a.firstChild);
    });
    // 2) Pozycje listy czatów po nazwie. Na prawdziwej stronie Muse
    // sidebar nie siedzi w <nav>/<aside> ani w linkach — to zwykłe
    // klikalne wiersze w lewym pasku. Skanujemy więc elementy z lewego
    // paska, których cały tekst to nazwa znanego czatu, i bierzemy
    // najwyższy taki element (wiersz), żeby nie dublować kropek.
    document.querySelectorAll("div, li, button, a, span").forEach((el) => {
      const color = museColorForChatName(el.textContent);
      if (!color) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || rect.left > 420 || rect.width > 480 || rect.height > 64) return;
      // Kropka ma siedzieć w jednej linii z nazwą, więc wstawiamy ją do
      // najgłębszego elementu z samą nazwą (uchwyt tekstu), a nie do
      // kontenera wiersza — tam lądowała nad nazwą.
      const deeper = [...el.querySelectorAll("div, li, button, a, span")].some(
        (d) => museColorForChatName(d.textContent) === color
      );
      if (deeper) return;
      if (el.querySelector(".muse-chat-dot")) return;
      const dot = document.createElement("span");
      dot.className = "muse-chat-dot";
      dot.style.background = COLOR_HEX[color] || COLOR_HEX.grey;
      el.insertBefore(dot, el.firstChild);
    });
  } finally {
    paintingDots = false;
  }
}

reportChat();
paintDots();
new MutationObserver(() => { reportChat(); paintDots(); }).observe(document.documentElement, {
  childList: true, subtree: true, characterData: true
});
setInterval(() => { reportChat(); paintDots(); }, 3000);
