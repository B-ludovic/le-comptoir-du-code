#!/usr/bin/env bash
# Rend la carte de partage (Open Graph) en FR et en EN.
#
#   bash scripts/og-image/render.sh
#
# Sortie : public/og-image.png (FR) et public/og-image-en.png (EN), 1200 × 630.
# Chrome capture à densité 2 (2400 × 1260), sips réduit ensuite : le texte est
# lissé par suréchantillonnage, plus net qu'une capture directe à densité 1.
# Prérequis : Google Chrome et sips (fourni avec macOS).

set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../.." && pwd)"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

render() {
  local lang="$1" out="$2"

  # --allow-file-access-from-files : sans lui, Chrome refuse de charger les
  # polices et variables.css depuis file:// (origine opaque).
  "$CHROME" \
    --headless=new \
    --disable-gpu \
    --hide-scrollbars \
    --allow-file-access-from-files \
    --user-data-dir="$TMP/profile" \
    --force-device-scale-factor=2 \
    --window-size=1200,630 \
    --virtual-time-budget=4000 \
    --screenshot="$TMP/$lang.png" \
    "file://$DIR/card.html#$lang" >/dev/null 2>&1

  sips --resampleHeightWidth 630 1200 "$TMP/$lang.png" --out "$ROOT/public/$out" >/dev/null
  echo "public/$out  $(sips -g pixelWidth -g pixelHeight "$ROOT/public/$out" | awk '/pixel/ {printf "%s ", $2}')  $(du -k "$ROOT/public/$out" | cut -f1) Ko"
}

render fr og-image.png
render en og-image-en.png
