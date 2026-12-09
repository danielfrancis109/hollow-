#!/bin/bash
# Build the painted "Hollow Run Hero" variant into painted-dist/ and write its wrapper page.
set -e
S=$(cd "$(dirname "$0")/.." && pwd)
cd "$S/src"
rm -rf "$S/src/painted-dist" "$S/painted-dist"
VITE_PAINTED=1 npx vite build -c spa.vite.config.ts --outDir ../painted-dist --emptyOutDir >/dev/null
mv "$S/src/painted-dist" "$S/painted-dist"
cd "$S/painted-dist/assets"
JS=$(ls index-*.js); CSS=$(ls styles-*.css)
cat > "$S/painted-dist/hollow-run-hero.html" <<HTML
<title>Hollow Run Hero</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@900&family=Lilita+One&display=swap">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" crossorigin href="./assets/$CSS">
<style>
/* Full game: the app fills the page on a fixed night palette. */
html,body{margin:0;background:#0b0614;color-scheme:dark}
:root{padding:0!important}
</style>
<div id="app"></div>
<div style="position:fixed;inset:0;pointer-events:none;z-index:1;background:radial-gradient(ellipse at 50% 48%,transparent 55%,rgba(4,6,14,.55) 100%)"></div>
<script type="module" crossorigin src="./assets/$JS"></script>
HTML
echo "built $JS"
