const COLOR_HEX = {
  grey: "#9e9e9e", blue: "#3b82f6", red: "#ef4444", yellow: "#eab308",
  green: "#22c55e", purple: "#a855f7", pink: "#ec4899",
  cyan: "#06b6d4", orange: "#f97316"
};
const COLOR_PL = {
  grey: "szary", blue: "niebieski", red: "czerwony", yellow: "żółty",
  green: "zielony", purple: "fioletowy", pink: "różowy",
  cyan: "cyjan", orange: "pomarańczowy"
};

const rowsEl = document.getElementById("rows");
const statusEl = document.getElementById("status");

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
  dot.style.background = COLOR_HEX[rule.color] || COLOR_HEX.grey;
  const sel = document.createElement("select");
  sel.className = "f-color";
  for (const c of MUSE_COLORS) {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = COLOR_PL[c];
    if (c === rule.color) opt.selected = true;
    sel.appendChild(opt);
  }
  sel.addEventListener("change", () => {
    dot.style.background = COLOR_HEX[sel.value] || COLOR_HEX.grey;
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

function render(rules) {
  rowsEl.innerHTML = "";
  rules.forEach(addRow);
}

document.getElementById("add").addEventListener("click", () => {
  addRow({ label: "", match: [], color: "grey" });
});

document.getElementById("save").addEventListener("click", () => {
  const rules = collect();
  chrome.storage.local.set({ museRules: rules }, () => {
    statusEl.textContent = "Zapisane. Karty Muse przeliczą kolory przy następnym otwarciu/przełączeniu.";
    setTimeout(() => (statusEl.textContent = ""), 5000);
  });
});

document.getElementById("reset").addEventListener("click", () => {
  chrome.storage.local.remove("museRules", () => {
    render(MUSE_DEFAULT_RULES);
    statusEl.textContent = "Przywrócono domyślne.";
    setTimeout(() => (statusEl.textContent = ""), 4000);
  });
});

museLoadRules().then(render);
