// Test panelu konfiguracji w jsdom: WIZUALNY wybór koloru — kafle mają
// prawdziwe kolory palety (style.background), podpisy zajętości, a klik
// kafla ustawia kolor wiersza. Żadnych nazw kolorów bez pokazania koloru.
const fs = require("fs");
const { JSDOM } = require("jsdom");

const html = fs.readFileSync(__dirname + "/../options.html", "utf8");
const dom = new JSDOM(html, { url: "chrome-extension://test/options.html", runScripts: "outside-only" });
const { window } = dom;

window.chrome = {
  storage: {
    local: {
      get: (k, cb) => cb({}),
      set: (o, cb) => cb && cb(),
      remove: (k, cb) => cb && cb()
    },
    onChanged: { addListener: () => {} }
  }
};

window.eval(
  fs.readFileSync(__dirname + "/../rules.js", "utf8") +
  "\n" +
  fs.readFileSync(__dirname + "/../options.js", "utf8")
);

let fail = 0;
function check(cond, name, extra) {
  if (cond) console.log("OK  ", name);
  else { console.log("FAIL", name, extra || ""); fail++; }
}

setTimeout(() => {
  const firstRow = window.document.querySelector("#rows tr");
  check(!!firstRow, "panel renderuje wiersze zasad");
  const btn = firstRow.querySelector(".f-color-btn");
  btn.click();
  const swatches = window.document.querySelectorAll(".swatch");
  check(swatches.length === 24, "wybór pokazuje 24 kafle kolorów", "jest: " + swatches.length);

  // Każdy kafel ma PRAWDZIWY kolor jako tło bloku (nie tylko nazwę)
  const blocks = [...window.document.querySelectorAll(".sw-block")];
  const hexes = new Set(blocks.map((b) => b.style.background));
  check(blocks.length === 24 && hexes.size === 24, "każdy kafel ma inny, prawdziwy kolor tła");

  // Zajętość: kafel zielony podpisany VOLT, limonkowy wolny
  const caps = [...window.document.querySelectorAll(".sw-cap")].map((c) => c.textContent);
  check(caps.includes("VOLT"), "kafel zajętego koloru podpisany nazwą czatu");
  check(caps.includes("wolny"), "wolne kolory podpisane jako wolne");

  // Klik kafla ustawia kolor wiersza
  const lime = [...window.document.querySelectorAll(".swatch")]
    .find((sw) => sw.querySelector(".sw-block").style.background === "rgb(132, 204, 22)");
  lime.click();
  check(firstRow.querySelector(".f-color").value === "lime", "klik kafla ustawia kolor wiersza (lime)");

  process.exit(fail ? 1 : 0);
}, 300);
