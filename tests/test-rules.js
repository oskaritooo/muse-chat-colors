// Test logiki zasad: znane czaty, nazwy w sidebarze, dopasowanie zasad.
const fs = require("fs");
const vm = require("vm");
const ctx = { console, chrome: { storage: { local: { get: (k, cb) => cb({}) } } } };
vm.createContext(ctx);
// const/let z rules.js nie lądują na obiekcie globalnym w vm — wystawiamy
// je ręcznie do asercji (w przeglądarce współdzielą zakres między plikami).
vm.runInContext(
  fs.readFileSync(__dirname + "/../rules.js", "utf8") +
  "\n;globalThis.MUSE_DEFAULT_RULES = MUSE_DEFAULT_RULES; globalThis.MUSE_DEFAULT = MUSE_DEFAULT;",
  ctx
);

let fail = 0;
function eq(actual, expected, name) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { console.log("OK  ", name); }
  else { console.log("FAIL", name, "— jest:", a, "oczekiwano:", e); fail++; }
}

// Znane czaty po id wątku z adresu
eq(ctx.museKnownChat("/thread/22222222-2222-4222-8222-222222222222")?.label, "Work", "Work po id");
eq(ctx.museKnownChat("/thread/44444444-4444-4444-8444-444444444444")?.color, "yellow", "Reading po id = yellow");
eq(ctx.museKnownChat("/thread/33333333-3333-4333-8333-333333333333")?.color, "purple", "pomysły po id = purple");
eq(ctx.museKnownChat("/thread/nieznany")?.label, undefined, "nieznany id = null");

// Nazwy z sidebaru Muse (przykłady)
eq(ctx.museColorForChatName("Main chat"), "grey", "sidebar: Main chat");
eq(ctx.museColorForChatName("Work"), "green", "sidebar: Work");
eq(ctx.museColorForChatName("Work · ideas and notes"), "purple", "sidebar: pomysły");
eq(ctx.museColorForChatName("Reading · a very lo…"), "yellow", "sidebar: ucięta nazwa z wielokropkiem");
eq(ctx.museColorForChatName("Reading · a very long chat name"), "yellow", "sidebar: Reading");
eq(ctx.museColorForChatName("some foreign text mentioning Work inside a message"), null, "treść wiadomości nie łapie koloru");

// Zasady po nazwie
eq(ctx.museMatchRule(ctx.MUSE_DEFAULT_RULES, "Work — Muse").color, "green", "zasada: work z tytułu karty");
eq(ctx.museMatchRule(ctx.MUSE_DEFAULT_RULES, "Czat — Muse"), ctx.MUSE_DEFAULT, "ogólny tytuł = default");

process.exit(fail ? 1 : 0);
