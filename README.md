# Muse — Chat Colors

A tiny Chrome extension that color-codes your Muse chats so you stop
mixing up threads.

Chrome cannot color a single tab — only tab groups have colors. This
extension uses that: every Muse tab is automatically put into an
**unnamed tab group in the color of its chat** (no extra label widening
your tab bar), a **thin color bar** appears at the top of the page, and a
**colored dot** shows next to each chat in the Muse sidebar, aligned
with the chat name.

![version](https://img.shields.io/badge/version-0.7.2-green)

## How chats are recognized

1. Known chats are matched by the thread id in the URL (configurable in
   `rules.js` — the shipped map contains the author's own chats; replace
   the ids with yours).
2. Custom rules from the options page: name, keywords, color.
3. Any other chat gets a **random color that is remembered** — the same
   chat always keeps the same color. You can re-roll a chat's color from
   the extension popup.

## Install (unpacked)

1. Download or clone this repository.
2. Open `chrome://extensions`, enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing
   `manifest.json`.
4. Open or refresh your Muse tabs.

To update: overwrite the files in the same folder, click the refresh
icon on the extension card at `chrome://extensions`, refresh Muse tabs.

## Configuration

Click the extension icon → **Open color settings**, or
`chrome://extensions` → Details → Extension options. There you can add
your own chats (name, keywords, color). Changes apply immediately, no
reinstall needed.

## Tests

```bash
cd tests && npm install   # jsdom, once
cd .. && bash run-tests.sh
```

`run-tests.sh` checks JS syntax, manifest/file consistency and runs 35
assertions across the rules engine, the tab-grouping background script
and the page script (jsdom, with a sidebar mock matching the real Muse
layout). `bash build.sh` builds a release zip only when all tests pass.

## Privacy

The extension runs only on `muse.ai` pages. It stores chat→color
assignments locally in your browser (`chrome.storage.local`). It sends
nothing anywhere.

## License

MIT

---

## Po polsku

Małe rozszerzenie Chrome, które koloruje czaty Muse, żeby przestały się
mylić: każda karta trafia do beztytułowej grupy kart w kolorze czatu
(sama kolorowa kropka grupy, bez drugiego tytułu), u góry strony widać
cienki pasek w kolorze czatu, a na liście czatów w sidebarze stoi
kolorowa kropka w jednej linii z nazwą czatu.

Znane czaty rozpoznaje po identyfikatorze wątku w adresie (mapa w
`rules.js` — wpisz własne id), własne zasady dodasz w opcjach
rozszerzenia, a każdy inny czat dostaje losowy kolor, który jest
zapamiętywany (ten sam czat = ten sam kolor; przelosowanie koloru jest
pod ikoną rozszerzenia).

Instalacja: pobierz repozytorium, na `chrome://extensions` włącz tryb
dewelopera i wybierz „Załaduj rozpakowane”, wskazując folder z plikiem
`manifest.json`. Rozszerzenie działa tylko na muse.ai i niczego nigdzie
nie wysyła — przypisania kolorów trzyma lokalnie w przeglądarce.
