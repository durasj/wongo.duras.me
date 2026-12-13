#!/usr/bin/env bash
# Run after npm run generate:pieces. Requires Blender 4.3 and ImageMagick.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

blender -b -t 6 --python-exit-code 1 -P scripts/render-rulebook.py -- "$work/pieces.webp" tacustav

# 210 × 229 mm at 300 dpi. Place the transparent render and its shadows
# above the front lip of the bench. Share the result with the web preview.
convert scripts/art/tacustav-workbench.webp -resize '2480x2704!' \
    "$work/pieces.webp" -gravity South -geometry +0+176 -compose Over -composite \
    -quality 94 public/art/tacustav-construction.webp
