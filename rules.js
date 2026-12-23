// Domyślne zasady kolorów dla czatów Muse.
// Kolejność ma znaczenie: pierwsze dopasowanie wygrywa, więc najpierw
// bardziej szczegółowe nazwy, na końcu ogólne.
// Dozwolone kolory grup kart Chrome: grey, blue, red, yellow, green,
// purple, pink, cyan, orange.
// Te domyślne można nadpisać w panelu konfiguracji (options.html) —
// panel zapisuje własną listę w pamięci przeglądarki.
const MUSE_DEFAULT_RULES = [
  // Examples — edit in the extension options page or here.
  { match: ["work"],    label: "Work",    color: "green"  },
  { match: ["reading"], label: "Reading", color: "yellow" }
];
const MUSE_DEFAULT = { label: "Muse", color: "grey" };

// Known chats by thread id from the page URL
// (muse.ai/thread/<id>) — najpewniejsze rozpoznanie, niezależne od
// tytułu karty i układu sidebaru.
const MUSE_KNOWN_CHATS = [
  // Examples — replace the ids with your own Muse thread ids
  // (the id is the last part of the chat URL: muse.ai/thread/<id>).
  { id: "11111111-1111-4111-8111-111111111111", label: "Main", color: "grey", names: ["Main chat", "Main"] },
  { id: "22222222-2222-4222-8222-222222222222", label: "Work", color: "green", names: ["Work"] },
  { id: "33333333-3333-4333-8333-333333333333", label: "Work · ideas", color: "purple", names: ["Work · ideas and notes", "Work · ideas"] },
  { id: "44444444-4444-4444-8444-444444444444", label: "Reading", color: "yellow", names: ["Reading · a very long chat name", "Reading"] }
];

// Kolor kropki dla nazwy czatu z listy w sidebarze Muse.
// Dopasowanie też dla nazw uciętych wielokropkiem („Instrukcja szukania pra…”).
function museColorForChatName(text) {
  const t = (text || "").replace(/\s+/g, " ").trim();
  if (!t || t.length > 60) return null;
  const truncated = /[…\.]+$/.test(t);
  const bare = t.replace(/[…\.]+$/, "").trim();
  for (const chat of MUSE_KNOWN_CHATS) {
    for (const name of chat.names || [chat.label]) {
      if (t === name) return chat.color;
      if (truncated && name.startsWith(bare) && bare.length >= 6) return chat.color;
    }
  }
  return null;
}

function museKnownChat(pathOrUrl) {
  const s = String(pathOrUrl || "");
  for (const chat of MUSE_KNOWN_CHATS) {
    if (s.includes(chat.id)) return chat;
  }
  return null;
}
const MUSE_COLORS = ["grey", "blue", "red", "yellow", "green", "purple", "pink", "cyan", "orange"];

function museMatchRule(rules, title) {
  const t = (title || "").toLowerCase();
  for (const rule of rules || []) {
    if ((rule.match || []).some((m) => m && t.includes(String(m).toLowerCase()))) {
      return rule;
    }
  }
  return MUSE_DEFAULT;
}

function museLoadRules() {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.get("museRules", (data) => {
        if (data && Array.isArray(data.museRules) && data.museRules.length) {
          resolve(data.museRules);
        } else {
          resolve(MUSE_DEFAULT_RULES);
        }
      });
    } catch (e) {
      resolve(MUSE_DEFAULT_RULES);
    }
  });
}
