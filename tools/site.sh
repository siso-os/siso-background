#!/usr/bin/env bash
# tools/site.sh: build the public site into site/ (not committed): the front page (front/, a world to build in) at /, the
# breakdown (every asset as stills on black) at /pieces, the live scene at /scene, the README's media at /media/, the
# painted art at /img/ (tools/art.py) and the T3 chapters at /chapters/ (tools/cut.py). A checkout that hasn't built those two takes them from the live site.
# Publish it with `npx wrangler deploy` from this folder (wrangler.jsonc).
# Needs Node, ImageMagick and Chromium (CHROME names it), as tools/stills.mjs paints the stills. Last line: PASS or FAIL.
set -euo pipefail
cd "$(dirname "$0")/.."
trap 'echo FAIL' ERR
node tools/clean-check.mjs
rm -rf site && mkdir -p site
cp -r src refs art LICENSE site/
cp -r media site/
for d in img chapters; do
  [ -f "$d/index.json" ] || node tools/keep.mjs "$d"
  cp -r "$d" site/
done
cp breakdown.html site/pieces.html
cp index.html site/scene.html
node tools/stills.mjs --out "$PWD/site/stills" | tail -3
test -s site/stills/index.json
node tools/front.mjs site | tail -6
find site -name '.*' -prune -exec rm -rf {} +
du -sh site
echo PASS
