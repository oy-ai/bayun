#!/bin/sh
# Renders the link previews (one per language) and the icons with a headless Chromium. Usage: CHROME=/path/to/chrome share-src/render.sh
# On macOS, so that the system font is the same as on the page there.
set -eu
: "${CHROME:?set CHROME to a Chromium binary}"
cd "$(dirname "$0")/.."
src="file://$PWD/share-src"
prof="$(mktemp -d)"
trap 'rm -rf "$prof" "$prof.figures" share-src/.card*.html' EXIT
shot() { rm -f "$1"; "$CHROME" --headless --hide-scrollbars --allow-file-access-from-files --user-data-dir="$prof" --force-device-scale-factor=1 --window-size="$2" --screenshot="$1" "$3" 2>/dev/null; test -s "$1"; }
node charts.mjs --card share-src/.card.html "$prof.figures"   # the figures come from bench/release-series.json
shot "$PWD/share/2x-llama-cpp.png" 1200,630 "$src/.card.html"
node build.mjs --cards   # the other languages, with the words of their pages
for f in share-src/.card-*.html; do
  l="${f#share-src/.card-}"; l="${l%.html}"
  shot "$PWD/share/2x-llama-cpp-$l.png" 1200,630 "$src/.card-$l.html"
done
cp "$prof.figures" share-src/card.figures   # only once the pictures are there
shot "$PWD/apple-touch-icon.png" 180,180 "$src/icon.html"
shot "$PWD/favicon-96.png" 96,96 "$src/icon.html"
for n in 192 512; do shot "$PWD/icon-$n.png" "$n,$n" "$src/icon.html"; done
for n in 16 32; do shot "$prof/$n.png" "$n,$n" "$src/icon.html"; done
# favicon.ico is a small header with the two PNG files behind it
node -e 'const fs=require("fs"),p=[16,32].map(n=>[n,fs.readFileSync(process.argv[1]+"/"+n+".png")]);let at=6+16*p.length;
const h=Buffer.alloc(at);h.writeUInt16LE(1,2);h.writeUInt16LE(p.length,4);
p.forEach(([n,b],i)=>{const o=6+16*i;h[o]=h[o+1]=n;h.writeUInt16LE(1,o+4);h.writeUInt16LE(32,o+6);h.writeUInt32LE(b.length,o+8);h.writeUInt32LE(at,o+12);at+=b.length});
fs.writeFileSync("favicon.ico",Buffer.concat([h,...p.map(x=>x[1])]))' "$prof"
