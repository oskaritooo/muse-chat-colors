// Panel konfiguracji: zasady kolorów + wybór koloru z palety 24.
// Przy każdym kolorze widać, który czat go już używa (znane czaty,
// zapamiętane przypisania i inne wiersze zasad), albo że jest wolny.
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
  const sel = document.createElement("select");
  sel.className = "f-color";
  for (const p of MUSE_PALETTE) {
    const opt = document.createElement("option");
    opt.value = p.id;
    const usedBy = occupancy[p.id];
    opt.textContent = usedBy && usedBy !== rule.label
      ? `${p.name} — ${usedBy}`
      : `${p.name} — wolny`;
    if (p.id === rule.color) opt.selected = true;
    sel.appendChild(opt);
  }
  sel.addEventListener("change", () => {
    dot.style.background = museHexFor(sel.value);
  });
  tdColor.appendChild(dot);
  tdColor.appendChild(sel);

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
