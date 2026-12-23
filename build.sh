#!/usr/bin/env bash
# Budowa paczki zip dodatku — tylko gdy wszystkie testy przechodzą.
#   bash build.sh
# Nazwa paczki bierze się z wersji w manifest.json,
# np. nakladka-muse-chrome-0.6.2.zip obok folderu dodatku.
set -eu
cd "$(dirname "$0")"

bash run-tests.sh

VERSION=$(node -e "console.log(JSON.parse(require('fs').readFileSync('manifest.json','utf8')).version)")
OUT="../nakladka-muse-chrome-${VERSION}.zip"
rm -f "$OUT"
zip -j "$OUT" manifest.json background.js content.js content.css rules.js \
  options.html options.js popup.html popup.js README.md >/dev/null
echo
echo "PACZKA GOTOWA: $OUT"
unzip -l "$OUT"
