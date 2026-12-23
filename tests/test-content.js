// Test content.js w jsdom na makiecie strony Muse wzorowanej na prawdziwej stronie: sidebar (nav) z przyciskami czatów bez href, tytuł „Czat — Muse”.
const fs = require("fs");
const { JSDOM } = require("jsdom");

// Makieta jak prawdziwa strona Muse: sidebar to zwykłe
// divy (bez <nav>, bez linków, bez przycisków), tytuł karty ogólny.
const html = `<!DOCTYPE html><html><head><title>Czat — Muse</title></head><body>
<div class="sidebar">
  <div class="row"><span>Main chat</span></div>
  <div class="row"><span>Work</span></div>
  <div class="row"><span>Work · ideas and notes</span></div>
  <div class="row"><span>Reading · a very long chat name</span></div>
  <div class="row"><span>Reading · a very lo…</span></div>
</div>
<main><h1></h1><p>treść rozmowy o Work i innych rzeczach</p></main>
</body></html>`;

const dom = new JSDOM(html, {
  url: "https://muse.ai/thread/22222222-2222-4222-8222-222222222222",
  runScripts: "outside-only",
  pretendToBeVisual: true
});
const { window } = dom;

// jsdom nie liczy layoutu — dokładamy prosty getBoundingClientRect.
window.Element.prototype.getBoundingClientRect = function () {
  return { width: 200, height: 20, left: 10, top: 10, right: 210, bottom: 30, x: 10, y: 10 };
};

let messageListener = null;
const sent = [];
window.chrome = {
  storage: {
    local: {
      get: (k, cb) => cb({}),
      set: (o, cb) => cb && cb(),
      remove: (k, cb) => cb && cb()
    },
    onChanged: { addListener: () => {} }
  },
  runtime: {
    sendMessage: (msg) => sent.push(msg),
    onMessage: { addListener: (fn) => { messageListener = fn; } }
  }
};
window.MutationObserver = window.MutationObserver || class { observe() {} disconnect() {} };

const src =
  fs.readFileSync(__dirname + "/../rules.js", "utf8") +
  "\n" +
  fs.readFileSync(__dirname + "/../content.js", "utf8");
window.eval(src);

let fail = 0;
function check(cond, name, extra) {
  if (cond) console.log("OK  ", name);
  else { console.log("FAIL", name, extra || ""); fail++; }
}

setTimeout(() => {
  // Kropki w sidebarze przy nazwach czatów
  const dots = {};
  window.document.querySelectorAll(".sidebar .row").forEach((b) => {
    const d = b.querySelector(".muse-chat-dot");
    if (d) dots[b.textContent.trim()] = d.style.background;
  });
  check(dots["Work"] === "rgb(34, 197, 94)", "kropka Work zielona", JSON.stringify(dots));
    check(dots["Work · ideas and notes"] === "rgb(139, 92, 246)", "kropka pomysły fioletowa");
  check(dots["Reading · a very long chat name"] === "rgb(234, 179, 8)", "kropka Reading żółta");
      check(!!dots["Reading · a very lo…"], "kropka przy uciętej nazwie");

  // Treść rozmowy bez kropek
  check(!window.document.querySelector("main .muse-chat-dot"), "brak kropek w treści rozmowy");

  // Kropka siedzi w uchwycie tekstu (span z nazwą), w jednej linii z nazwą,
  // a nie w kontenerze wiersza (tam lądowała nad nazwą)
  const voltRow = [...window.document.querySelectorAll(".sidebar .row")]
    .find((r) => r.textContent.trim() === "Work");
  const voltDot = voltRow && voltRow.querySelector(".muse-chat-dot");
  check(!!voltDot && voltDot.parentElement.tagName === "SPAN",
    "kropka Work w uchwycie tekstu, w linii z nazwą");

  // Pasek po przypisaniu z background; plakietki nie ma (zasłaniała przyciski)
  check(typeof messageListener === "function", "content nasłuchuje przypisań");
  messageListener({ type: "museAssignment", label: "Work", color: "green" });
  const bar = window.document.getElementById("muse-chat-color-bar");
  check(!!bar && bar.style.background === "rgb(34, 197, 94)", "pasek zielony");
  check(!window.document.getElementById("muse-chat-color-pill"), "brak plakietki z nazwą");

  // Raport nazwy czatu do background (nazwa nie jest tytułem karty)
  check(sent.some((m) => m.type === "chatInfo"), "chatInfo wysłane do background");

  process.exit(fail ? 1 : 0);
}, 300);
