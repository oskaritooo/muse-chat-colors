importScripts("rules.js");

// Chrome nie pozwala pokolorować pojedynczej karty bezpośrednio.
// Kolor ma grupa kart, więc każdy czat Muse ląduje w swojej grupie.
//
// Rozpoznawanie czatu, w kolejności:
// 1) nazwa czatu przysłana ze strony przez content.js (sidebar/nagłówek),
// 2) zasady z konfiguracji dopasowane do nazwy albo tytułu karty,
// 3) losowy kolor przypisany do adresu czatu i zapamiętany —
//    ten sam czat zawsze wraca do tego samego koloru.

const busy = new Set();

// Losowanie z palety 24, bez kolizji: liczymy, ile czatów używa każdego
// koloru palety (znane czaty + dotychczasowe przypisania) i losujemy
// spośród najrzadziej używanych — nowy czat nie dostanie koloru, który
// już świeci gdzie indziej, dopóki są rzadsze.
function colorCounts(map) {
  const counts = {};
  for (const p of MUSE_PALETTE) counts[p.id] = 0;
  for (const chat of MUSE_KNOWN_CHATS) {
    if (chat.color in counts) counts[chat.color]++;
  }
  for (const k of Object.keys(map || {})) {
    const c = map[k] && map[k].color;
    if (c in counts) counts[c]++;
  }
  return counts;
}

function randomColor(except, map) {
  const ids = MUSE_PALETTE.map((p) => p.id);
  const counts = colorCounts(map);
  let min = Infinity;
  for (const c of ids) if (c !== except) min = Math.min(min, counts[c]);
  let pool = ids.filter((c) => c !== except && counts[c] === min);
  if (!pool.length) pool = ids.filter((c) => c !== except);
  return pool[Math.floor(Math.random() * pool.length)];
}

function getStorage(keys) {
  return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
}
function setStorage(obj) {
  return new Promise((resolve) => chrome.storage.local.set(obj, resolve));
}

const GENERIC_TITLES = ["", "muse", "czat — muse", "czat - muse", "muse — czat", "nowy czat"];

async function resolveAssignment(key, name) {
  const known = museKnownChat(key);
  if (known) {
    return { label: known.label, color: known.color, source: "known" };
  }
  const cleanName = GENERIC_TITLES.includes((name || "").trim().toLowerCase()) ? "" : (name || "");
  const rules = await museLoadRules();
  const rule = museMatchRule(rules, cleanName);
  if (rule !== MUSE_DEFAULT) {
    return { label: rule.label, color: rule.color, source: "rule" };
  }
  // Znany czat po nazwie — adres czatu głównego nie zawsze niesie id
  // wątku, a nazwa z sidebaru rozpoznaje go jednoznacznie. Bez tego
  // główny czat spadał do losowania i potrafił dostać cudzy kolor.
  const byName = museKnownChatByName(cleanName);
  if (byName) {
    return { label: byName.label, color: byName.color, source: "known" };
  }
  name = cleanName;
  const data = await getStorage("museAssignments");
  const map = data.museAssignments || {};
  if (key && map[key]) {
    if (name && map[key].label !== name && map[key].source === "random") {
      map[key].label = name;
      await setStorage({ museAssignments: map });
    }
    return map[key];
  }
  const assigned = {
    label: name || "Czat Muse",
    color: randomColor(null, map),
    source: "random"
  };
  if (key) {
    map[key] = assigned;
    await setStorage({ museAssignments: map });
  }
  return assigned;
}

// Grupy kart są BEZ tytułu: nazwana grupa dokłada kartom drugi tytuł
// (etykietę grupy obok tytułu karty) i rozpycha pasek kart. Bez tytułu
// Chrome pokazuje tylko kolorową kropkę grupy. Która grupa jest którego
// czatu, pamiętamy sami w storage (museGroups: adres czatu -> id grupy).
async function applyToTab(tab, assignment, key) {
  if (!tab || tab.id == null) return;
  if (busy.has(tab.id)) return;
  busy.add(tab.id);
  try {
    const data = await getStorage("museGroups");
    const groupsMap = data.museGroups || {};
    let groupId = key ? groupsMap[key] : undefined;
    let used = false;
    if (groupId != null) {
      try {
        const g = await chrome.tabGroups.get(groupId);
        if (g.windowId === tab.windowId) {
          if (tab.groupId === groupId && g.color === museGroupFor(assignment.color) && !g.title) {
            return;
          }
          if (tab.groupId !== groupId) {
            await chrome.tabs.group({ tabIds: tab.id, groupId });
          }
          used = true;
        }
      } catch (_) { /* grupa już nie istnieje */ }
    }
    if (!used) {
      groupId = await chrome.tabs.group({ tabIds: tab.id });
      if (key) {
        groupsMap[key] = groupId;
        await setStorage({ museGroups: groupsMap });
      }
    }
    await chrome.tabGroups.update(groupId, {
      title: "",
      color: museGroupFor(assignment.color),
      collapsed: false
    });
    // Pasek i plakietka na stronie mają dostać ten sam kolor i nazwę.
    chrome.tabs.sendMessage(tab.id, {
      type: "museAssignment",
      label: assignment.label,
      color: assignment.color
    }).catch(() => {});
  } catch (e) {
    // Karta mogła zostać zamknięta w trakcie — odpuszczamy.
  } finally {
    busy.delete(tab.id);
  }
}

async function handleTab(tab, name) {
  if (!tab || !tab.url || !/^https:\/\/([^.]+\.)?muse\.ai\//.test(tab.url)) return;
  let key = "";
  try { key = new URL(tab.url).pathname; } catch (_) {}
  const assignment = await resolveAssignment(key, name || tab.title || "");
  await applyToTab(tab, assignment, key);
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === "chatInfo" && sender.tab) {
    handleTab(sender.tab, msg.name || "");
  }
  if (msg && msg.type === "reroll" && msg.tabId != null) {
    (async () => {
      const tab = await chrome.tabs.get(msg.tabId).catch(() => null);
      if (!tab || !tab.url) return;
      let key = "";
      try { key = new URL(tab.url).pathname; } catch (_) {}
      const data = await getStorage("museAssignments");
      const map = data.museAssignments || {};
      const prev = map[key];
      map[key] = {
        label: (prev && prev.label) || "Czat Muse",
        color: randomColor(prev && prev.color, map),
        source: "random"
      };
      await setStorage({ museAssignments: map });
      await applyToTab(tab, map[key], key);
    })();
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" || changeInfo.title) {
    handleTab(tab, "");
  }
});
