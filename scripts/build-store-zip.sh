#!/usr/bin/env bash
# Builds the Chrome Web Store package from the current code, with the manifest at the top level of the zip, as the store requires.
# Only the files the extension needs are included: no tests, store images, documents or website files.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(python3 -c "import json; print(json.load(open('manifest.json'))['version'])")
OUT="dist/selut-${VERSION}-chrome-web-store.zip"
mkdir -p dist && rm -f "$OUT"
zip -q "$OUT" manifest.json popup.html popup.css popup.js pdf.js scoring.js rules.js analyser.js recorder.js trackers.js \
  icons/icon-16.png icons/icon-32.png icons/icon-48.png icons/icon-128.png icons/logo.svg
echo "built $OUT"
