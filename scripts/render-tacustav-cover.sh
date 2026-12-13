#!/usr/bin/env bash
# Run after npm run generate:print-kit. Requires Blender 4.3, pdftoppm and ImageMagick.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

blender -b -t 6 --python-exit-code 1 -P scripts/render-rulebook.py -- "$work/pieces.webp" tacustav

# The left square holds the velvet pouch and gems, the right strip the timer.
convert scripts/art/game-accessories.webp -crop 1024x1024+0+0 +repage -resize 741x741 "$work/pouch.png"
convert scripts/art/game-accessories.webp -crop 512x1024+1024+0 +repage -resize 464x928 "$work/timer.png"

# Match the left-hand window light and keep the timer's shadow on the bench.
convert "$work/pouch.png" -background '#37170b' -shadow 65x12+0+0 +repage "$work/pouch-shadow.png"
convert -size 640x300 xc:none -fill '#301609b0' -draw 'ellipse 165,138 110,46 0,360' -blur 0x11 \
    \( -size 640x300 xc:none -fill '#341c1070' -draw 'ellipse 331,162 190,56 0,360' -blur 0x43 \) \
    -composite "$work/timer-shadow.png"

# 210 × 229 mm at 300 dpi. Move the entire layout with the edge of each bench.
compose_cover() {
    local backdrop="$1" offset="$2" output="$3"
    convert "$backdrop" -resize '2480x2704!' -compose Over -gravity NorthWest \
        "$work/pouch-shadow.png" -geometry "-120+$((1562-offset))" -composite \
        "$work/pouch.png" -geometry "-109+$((1571-offset))" -composite \
        "$work/timer-shadow.png" -geometry "+2010+$((1914-offset))" -composite \
        "$work/timer.png" -geometry "+1934+$((1314-offset))" -composite \
        "$work/pieces.webp" -gravity South -geometry "+0+$offset" -composite \
        -quality 94 "$output"
}
compose_cover scripts/art/tacustav-workbench.webp 176 public/art/tacustav-construction.webp
compose_cover scripts/art/pat-a-mat-workbench.webp 72 public/art/pat-a-mat.webp

# Export the two small portraits used in the tips from the same workshop.
convert scripts/art/pat-a-mat-workbench.webp -resize '1254x1254!' -crop 330x330+170+50 +repage -quality 95 public/art/pat.jpg
convert scripts/art/pat-a-mat-workbench.webp -resize '1254x1254!' -crop 330x330+847+45 +repage -quality 95 public/art/mat.jpg
