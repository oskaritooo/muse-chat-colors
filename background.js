importScripts("rules.js");

// Chrome nie pozwala pokolorować pojedynczej karty bezpośrednio.
// Kolor ma grupa kart, więc każdy czat Muse ląduje w swojej grupie.
//
// Rozpoznawanie czatu, w kolejności:
// 1) nazwa czatu przysłana ze strony przez content.js (sidebar/nagłówek),
// 2) zasady z konfiguracji dopasowane do nazwy albo tytułu karty,
// 3) losowy kolor przypisany do adresu czatu i zapamiętany —
//    ten sam czat zawsze wraca do tego samego koloru.

const RANDOM_COLORS = ["blue", "red", "yellow", "green", "purple", "pink", "cyan", "orange"];
const busy = new Set();

function randomColor(except) {
  const pool = RANDOM_COLORS.filter((c) => c !== except);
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
    color: randomColor(),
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
          if (tab.groupId === groupId && g.color === assignment.color && !g.title) {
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
      color: assignment.color,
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
        color: randomColor(prev && prev.color),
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
