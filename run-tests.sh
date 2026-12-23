#!/usr/bin/env bash
# Pełne sprawdzenie dodatku „Muse — kolory czatów” jedną komendą:
#   bash run-tests.sh
# Sprawdza składnię plików, manifest i puszcza trzy zestawy testów.
# Kod wyjścia 0 = wszystko działa, 1 = coś nie przeszło.
set -u
cd "$(dirname "$0")"

fail=0
step() { echo; echo "== $1"; }

step "1/6 Składnia JavaScript"
for f in rules.js background.js content.js options.js popup.js; do
  if node --check "$f"; then echo "OK   $f"; else echo "FAIL $f"; fail=1; fi
done

step "2/6 Manifest"
node -e "
const fs = require('fs');
const m = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
const files = new Set();
if (m.background) files.add(m.background.service_worker);
if (m.options_page) files.add(m.options_page);
if (m.action && m.action.default_popup) files.add(m.action.default_popup);
(m.content_scripts || []).forEach(cs => { (cs.js || []).forEach(f => files.add(f)); (cs.css || []).forEach(f => files.add(f)); });
let bad = 0;
for (const f of files) if (!fs.existsSync(f)) { console.log('FAIL brak pliku z manifestu:', f); bad = 1; }
console.log('wersja dodatku:', m.version);
process.exit(bad);
" || fail=1

step "3/6 Test zasad (rules.js)"
node tests/test-rules.js || fail=1

step "4/6 Test grup kart (background.js)"
node tests/test-background.js || fail=1

step "5/6 Test strony (content.js, jsdom)"
node tests/test-content.js || fail=1

step "6/6 Test panelu konfiguracji (options.js, jsdom)"
node tests/test-options.js || fail=1

echo
if [ "$fail" -eq 0 ]; then
  echo "WYNIK: wszystko przechodzi."
else
  echo "WYNIK: są błędy, paczki nie budować."
fi
exit $fail
