// Test background.js na stubach Chrome API: grupowanie kart, kolory,
// brak tytułu grupy, losowy kolor zapamiętany dla nieznanego czatu.
const fs = require("fs");
const vm = require("vm");

const storage = {};
let nextGroupId = 100;
const groups = new Map(); // id -> {id, windowId, title, color}
const listeners = {};

const chrome = {
  storage: {
    local: {
      get: (keys, cb) => {
        const out = {};
        const list = Array.isArray(keys) ? keys : [keys];
        for (const k of list) if (k in storage) out[k] = storage[k];
        cb(out);
      },
      set: (obj, cb) => { Object.assign(storage, obj); if (cb) cb(); },
      remove: (k, cb) => { delete storage[k]; if (cb) cb(); }
    },
    onChanged: { addListener: () => {} }
  },
  tabs: {
    group: async ({ tabIds, groupId }) => {
      if (groupId != null) {
        const t = tabs.get(tabIds);
        t.groupId = groupId;
        return groupId;
      }
      const id = nextGroupId++;
      const t = tabs.get(tabIds);
      groups.set(id, { id, windowId: t.windowId, title: "?", color: "grey" });
      t.groupId = id;
      return id;
    },
    get: async (id) => tabs.get(id),
    sendMessage: async () => {},
    onUpdated: { addListener: (fn) => { listeners.onUpdated = fn; } },
    onCreated: { addListener: () => {} }
  },
  tabGroups: {
    get: async (id) => {
      const g = groups.get(id);
      if (!g) throw new Error("no group");
      return g;
    },
    update: async (id, props) => { Object.assign(groups.get(id), props); },
    query: async () => [...groups.values()]
  },
  runtime: {
    onMessage: { addListener: (fn) => { listeners.onMessage = fn; } }
  }
};
const tabs = new Map();
function fakeTab(id, url, title) {
  const t = { id, url, title, windowId: 1, groupId: -1 };
  tabs.set(id, t);
  return t;
}

const ctx = { console, chrome, URL, setTimeout };
ctx.importScripts = () => {
  vm.runInContext(fs.readFileSync(__dirname + "/../rules.js", "utf8"), ctx);
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + "/../background.js", "utf8"), ctx);

let fail = 0;
function check(cond, name, extra) {
  if (cond) console.log("OK  ", name);
  else { console.log("FAIL", name, extra || ""); fail++; }
}
const tick = () => new Promise((r) => setTimeout(r, 30));

(async () => {
  // 1) Czat Work po id wątku, tytuł karty ogólny — ma dostać zieloną grupę bez tytułu
  const t1 = fakeTab(1, "https://muse.ai/thread/22222222-2222-4222-8222-222222222222", "Czat — Muse");
  listeners.onUpdated(1, { status: "complete" }, t1);
  await tick();
  const g1 = groups.get(t1.groupId);
  check(g1 && g1.color === "green", "Work: grupa zielona", JSON.stringify(g1));
  check(g1 && g1.title === "", "Work: grupa bez tytułu (brak podwójnego tytułu karty)");

  // 2) Reading po id — żółta
  const t2 = fakeTab(2, "https://muse.ai/thread/44444444-4444-4444-8444-444444444444", "Czat — Muse");
  listeners.onUpdated(2, { status: "complete" }, t2);
  await tick();
  check(groups.get(t2.groupId)?.color === "yellow", "Reading: grupa żółta");

  // 3) Nieznany czat — losowy kolor, ale stabilny przy ponownym otwarciu
  const t3 = fakeTab(3, "https://muse.ai/thread/00000000-1111-2222-3333-444444444444", "Czat — Muse");
  listeners.onUpdated(3, { status: "complete" }, t3);
  await tick();
  const c3 = groups.get(t3.groupId)?.color;
  check(c3 && c3 !== "grey", "nieznany czat: dostał losowy kolor", c3);
  const t4 = fakeTab(4, "https://muse.ai/thread/00000000-1111-2222-3333-444444444444", "Czat — Muse");
  listeners.onUpdated(4, { status: "complete" }, t4);
  await tick();
  check(groups.get(t4.groupId)?.color === c3, "nieznany czat: ten sam kolor za drugim razem");
  check(t4.groupId === t3.groupId, "nieznany czat: ta sama grupa, nie nowa");

  // 4) Nazwa ze strony (chatInfo) dla czatu spoza znanych — plakietka i grupa z tą nazwą
  const t5 = fakeTab(5, "https://muse.ai/thread/99999999-8888-7777-6666-555555555555", "Czat — Muse");
  listeners.onMessage({ type: "chatInfo", name: "Work" }, { tab: t5 });
  await tick();
  check(groups.get(t5.groupId)?.color === "green", "chatInfo Work: grupa zielona");

  // 5) Czat główny po nazwie, adres bez id wątku — ma być szary, nie losowy
  // (bug: główny czat dostał losowy kolor innego czatu)
  const t7 = fakeTab(7, "https://muse.ai/", "Czat — Muse");
  listeners.onMessage({ type: "chatInfo", name: "Main chat" }, { tab: t7 });
  await tick();
  check(groups.get(t7.groupId)?.color === "grey", "główny czat po nazwie: grupa szara");

  // 6) Dwa kolejne nieznane czaty nie dostają tego samego koloru
  const t8 = fakeTab(8, "https://muse.ai/thread/aaaaaaaa-0000-0000-0000-000000000001", "Czat — Muse");
  listeners.onUpdated(8, { status: "complete" }, t8);
  await tick();
  const t9 = fakeTab(9, "https://muse.ai/thread/aaaaaaaa-0000-0000-0000-000000000002", "Czat — Muse");
  listeners.onUpdated(9, { status: "complete" }, t9);
  await tick();
  const a8 = storage.museAssignments?.["/thread/aaaaaaaa-0000-0000-0000-000000000001"]?.color;
  const a9 = storage.museAssignments?.["/thread/aaaaaaaa-0000-0000-0000-000000000002"]?.color;
  check(!!a8 && !!a9 && a8 !== a9, "dwa nieznane czaty: różne kolory palety", a8 + " vs " + a9);

  // 7) Karta spoza muse.ai ignorowana
  const t6 = fakeTab(6, "https://example.com/", "Example");
  listeners.onUpdated(6, { status: "complete" }, t6);
  await tick();
  check(t6.groupId === -1, "example.com: bez grupy");

  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
