// Panel konfiguracji: zasady kolorów + WIZUALNY wybór koloru z palety 24.
// Kolor wybiera się z kafli w prawdziwym kolorze, nie z nazw — przy każdym
// kaflu widać, który czat go już używa, albo że jest wolny.
const rowsEl = document.getElementById("rows");
const statusEl = document.getElementById("status");

// Mapa kolor palety -> nazwa czatu, który go używa.
function buildOccupancy(rules, assignments) {
  const occ = {};
  for (const chat of MUSE_KNOWN_CHATS) {
    if (!(chat.color in occ)) occ[chat.color] = chat.label;
  }
  for (const k of Object.keys(assignments || {})) {
    const a = assignments[k];
    if (a && a.color && !(a.color in occ)) occ[a.color] = a.label || "inny czat";
  }
  for (const r of rules || []) {
    if (r && r.color && !(r.color in occ)) occ[r.color] = r.label;
  }
  return occ;
}

let occupancy = {};
let openPanel = null;

function closePanel() {
  if (openPanel) { openPanel.remove(); openPanel = null; }
}
document.addEventListener("click", (e) => {
  if (openPanel && !openPanel.contains(e.target) &&
      !e.target.classList.contains("f-color-btn")) closePanel();
});

function makePicker(rule, dot) {
  const wrap = document.createElement("div");
  wrap.className = "picker";

  const hidden = document.createElement("input");
  hidden.type = "hidden";
  hidden.className = "f-color";
  hidden.value = rule.color || "grey";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "f-color-btn";
  const entry = musePaletteEntry(hidden.value);
  btn.textContent = entry ? entry.name : hidden.value;

  btn.addEventListener("click", () => {
    if (openPanel && openPanel.dataset.owner === hidden.value + rule.label) {
      closePanel();
      return;
    }
    closePanel();
    const panel = document.createElement("div");
    panel.className = "swatches";
    panel.dataset.owner = hidden.value + rule.label;
    for (const p of MUSE_PALETTE) {
      const usedBy = occupancy[p.id];
      const sw = document.createElement("button");
      sw.type = "button";
      sw.className = "swatch" + (p.id === hidden.value ? " sel" : "");
      sw.title = p.name + (usedBy && usedBy !== rule.label ? " — " + usedBy : " — wolny");
      const block = document.createElement("span");
      block.className = "sw-block";
      block.style.background = p.hex;
      const cap = document.createElement("span");
      cap.className = "sw-cap";
      cap.textContent = usedBy && usedBy !== rule.label ? usedBy : "wolny";
      sw.append(block, cap);
      sw.addEventListener("click", () => {
        hidden.value = p.id;
        dot.style.background = p.hex;
        btn.textContent = p.name;
        closePanel();
      });
      panel.appendChild(sw);
    }
    wrap.appendChild(panel);
    openPanel = panel;
  });

  wrap.append(hidden, btn);
  return wrap;
}

function addRow(rule) {
  const tr = document.createElement("tr");

  const tdLabel = document.createElement("td");
  const inLabel = document.createElement("input");
  inLabel.type = "text";
  inLabel.value = rule.label || "";
  inLabel.className = "f-label";
  tdLabel.appendChild(inLabel);

  const tdMatch = document.createElement("td");
  const inMatch = document.createElement("input");
  inMatch.type = "text";
  inMatch.value = (rule.match || []).join(", ");
  inMatch.className = "f-match";
  tdMatch.appendChild(inMatch);

  const tdColor = document.createElement("td");
  const dot = document.createElement("span");
  dot.className = "dot";
  dot.style.background = museHexFor(rule.color);
  tdColor.appendChild(dot);
  tdColor.appendChild(makePicker(rule, dot));

  const tdDel = document.createElement("td");
  const del = document.createElement("button");
  del.className = "del";
  del.textContent = "✕";
  del.title = "Usuń wiersz";
  del.addEventListener("click", () => tr.remove());
  tdDel.appendChild(del);

  tr.append(tdLabel, tdMatch, tdColor, tdDel);
  rowsEl.appendChild(tr);
}

function collect() {
  const rules = [];
  for (const tr of rowsEl.querySelectorAll("tr")) {
    const label = tr.querySelector(".f-label").value.trim();
    const match = tr.querySelector(".f-match").value
      .split(",").map((s) => s.trim()).filter(Boolean);
    const color = tr.querySelector(".f-color").value;
    if (label && match.length) rules.push({ label, match, color });
  }
  return rules;
}

function render(rules, assignments) {
  occupancy = buildOccupancy(rules, assignments);
  rowsEl.innerHTML = "";
  rules.forEach(addRow);
}

function loadAll() {
  chrome.storage.local.get("museAssignments", (data) => {
    museLoadRules().then((rules) => render(rules, data.museAssignments || {}));
  });
}

document.getElementById("add").addEventListener("click", () => {
  addRow({ label: "", match: [], color: "grey" });
});

document.getElementById("save").addEventListener("click", () => {
  const rules = collect();
  chrome.storage.local.set({ museRules: rules }, () => {
    statusEl.textContent = "Zapisane. Karty Muse przeliczą kolory przy następnym otwarciu/przełączeniu.";
    setTimeout(() => (statusEl.textContent = ""), 5000);
    loadAll();
  });
});

document.getElementById("reset").addEventListener("click", () => {
  chrome.storage.local.remove("museRules", () => {
    statusEl.textContent = "Przywrócono domyślne.";
    setTimeout(() => (statusEl.textContent = ""), 4000);
    loadAll();
  });
});

loadAll();
