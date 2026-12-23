// Paleta 24 kolorów czatów. Kropki w sidebarze i pasek na stronie mogą
// mieć dowolny kolor, więc każdy czat ma własny kolor z tej palety.
// Grupa kart w Chrome zna tylko 9 kolorów bazowych — pole `group` mówi,
// który bazowy kolor dostaje grupa dla danego koloru palety.
const MUSE_PALETTE = [
  { id: "red",        name: "czerwony",      hex: "#ef4444", group: "red"    },
  { id: "rose",       name: "malinowy",      hex: "#f43f5e", group: "red"    },
  { id: "burgundy",   name: "bordowy",       hex: "#9d174d", group: "pink"   },
  { id: "pink",       name: "różowy",        hex: "#ec4899", group: "pink"   },
  { id: "fuchsia",    name: "fuksja",        hex: "#d946ef", group: "purple" },
  { id: "purple",     name: "purpurowy",     hex: "#a855f7", group: "purple" },
  { id: "violet",     name: "fioletowy",     hex: "#8b5cf6", group: "purple" },
  { id: "deepviolet", name: "ciemny fiolet", hex: "#7c3aed", group: "purple" },
  { id: "indigo",     name: "indygo",        hex: "#6366f1", group: "blue"   },
  { id: "blue",       name: "niebieski",     hex: "#3b82f6", group: "blue"   },
  { id: "deepblue",   name: "ciemny błękit", hex: "#0284c7", group: "blue"   },
  { id: "sky",        name: "błękitny",      hex: "#0ea5e9", group: "blue"   },
  { id: "cyan",       name: "cyjan",         hex: "#06b6d4", group: "cyan"   },
  { id: "teal",       name: "morski",        hex: "#14b8a6", group: "cyan"   },
  { id: "emerald",    name: "szmaragdowy",   hex: "#059669", group: "green"  },
  { id: "green",      name: "zielony",       hex: "#22c55e", group: "green"  },
  { id: "olive",      name: "oliwkowy",      hex: "#65a30d", group: "green"  },
  { id: "lime",       name: "limonkowy",     hex: "#84cc16", group: "green"  },
  { id: "yellow",     name: "żółty",         hex: "#eab308", group: "yellow" },
  { id: "mustard",    name: "musztardowy",   hex: "#ca8a04", group: "yellow" },
  { id: "amber",      name: "bursztynowy",   hex: "#f59e0b", group: "yellow" },
  { id: "orange",     name: "pomarańczowy",  hex: "#f97316", group: "orange" },
  { id: "brown",      name: "brązowy",       hex: "#b45309", group: "orange" },
  { id: "grey",       name: "szary",         hex: "#6b7280", group: "grey"   }
];

function musePaletteEntry(id) {
  return MUSE_PALETTE.find((p) => p.id === id) || null;
}
function museHexFor(id) {
  const e = musePaletteEntry(id);
  return e ? e.hex : "#6b7280";
}
function museGroupFor(id) {
  const e = musePaletteEntry(id);
  return e ? e.group : "grey";
}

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
  { id: "33333333-3333-4333-8333-333333333333", label: "Work · ideas", color: "violet", names: ["Work · ideas and notes", "Work · ideas"] },
  { id: "44444444-4444-4444-8444-444444444444", label: "Reading", color: "yellow", names: ["Reading · a very long chat name", "Reading"] }
];

// Znany czat po nazwie (sidebar/nagłówek) — potrzebne tam, gdzie adres
// strony nie niesie id wątku, np. czat główny otwierany spoza listy.
function museKnownChatByName(name) {
  const t = (name || "").trim().toLowerCase();
  if (!t) return null;
  for (const chat of MUSE_KNOWN_CHATS) {
    const names = [...(chat.names || []), chat.label];
    if (names.some((n) => n.toLowerCase() === t)) return chat;
  }
  return null;
}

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
