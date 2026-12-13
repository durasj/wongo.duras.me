# Wongo editions

Both family editions ship together on `main` at https://wongo.duras.me. The old edition branch is no longer required to access Tačustav. Configuration lives in `src/data/editions.json`; the web app, QR generator and rulebook generator consume it.

## Links and persistence

| Edition | Entry / cover QR | Rulebooks |
| --- | --- | --- |
| Pat a Mat | `https://wongo.duras.me/?edition=pat-a-mat` | `/downloads/rulebook-{en,sk}.{html,pdf}` |
| Tačustav 2026 | `https://wongo.duras.me/?edition=tacustav-2026` | `/downloads/tacustav/rulebook-{en,sk}.{html,pdf}` |

The browser saves either `pat-a-mat` or `tacustav-2026` as `wongo-edition` without an expiry. Old printed links with `?edition=classic` and saved `classic` preferences resolve to Pat a Mat. A valid explicit query value overrides storage; otherwise the remembered value is used, with Pat a Mat as the default. Unknown values are ignored. The sidebar selector and browser Back/Forward navigation update the selection. Storage-disabled browsers still work through explicit links. This is a cosmetic preference, not authentication; browser data clearing or eviction can remove it.

## Rulebooks and covers

Both editions use four A4 pages in Slovak and English. The cover has the playing time (30+ minutes), player count, number of rounds, recommended age and an edition-specific QR code. The other pages cover the contents and quantities by player count, setup and play, then scoring. Each round uses the included two-minute timer. The players keep their gems and add up their points after nine rounds.

Both covers show the printable models from set 01, card 1, hard side, roll 6 (W3-H-033). `scripts/render-rulebook.py` imports the four STL files and applies only rotations and translations after conversion from millimetres. Both use the same perspective camera, left window light and oak shadow catcher. Each web introduction and rules page uses its own complete cover scene.

Three overlapping cards from set 01 sit between the pieces. The renderer reads the duplex positions from `d6-manifest.json` and crops the hard sides of cards 1–3 from `wongo-d6-20mm.pdf`. The top card and the red 15 mm die showing six match the example on page 3. The burgundy pouch of gems and the red two-minute sand timer come from `scripts/art/game-accessories.webp`.

The Pat a Mat scene in `public/art/pat-a-mat.webp` adapts the supplied character reference for the family edition. The pair stand behind a workbench with a crooked birdhouse. Each tip has one speaker and one portrait from that scene. Pat explains setup and scoring. Mat explains the two layers.

The Tačustav scene in `public/art/tacustav-construction.webp` places the four pieces in front of Axel.

Three men and one woman in white hard hats paint a wall with their backs to the camera. The man at far left wears a red shirt. The four swatches and rollers follow the colours of the cover models from left to right, in mango yellow, deep blue, red and cool mint green. The cover illustration and the tips on pages 2–4 use the same portrait of Axel, adapted from the original dog poster and saved as `public/art/tacustav/axel-stavbyveduci.jpg`. The lettering “STAVBYVEDÚCI” follows the tilt and curvature of the hard hat. The Slovak caption reads “Axel, stavbyvedúci”. The original poster files remain untouched.

The piece tables use the same print orientations and projection code as the D6 cards. The example uses the stored solution rotated 180 degrees to match the printed card. Both layers must match the printed footprint. Typography, illustrations of the layers and the QR code remain vector artwork in the exported PDF.

The How to play tab reads the same four static HTML manuals at build time. The web layout omits print headers and footers and puts the piece counts and worked solution behind disclosures. Each language has a direct PDF download. The original crew poster crops stay archived.

The web thumbnails use `cardPolygons` with the same support-free orientations as the printed cards. The current rotation in practice uses the same projection with automatic view selection disabled. Rebuild the app after regenerating the manuals or the piece manifest.

## Palette and functional printing

Flashforge PLA Matte, 1.75 mm: Mango Yellow (IDs 01–04), Blue (072C) (05–08), Red (09–12), Mint Green (13–16). Screen values originate in `src/data/pieces.json` and feed the pieces, sidebar swatches, logo, UI accents and score gems. Cream, ink and grey are neutral surfaces and text colours. Artwork shows approximate material colours.

Preserve the 16 shapes, physical dimensions, inventory counts, puzzle codes and verified solutions. Decorative artwork stays outside actual-size puzzle grids. Piece IDs and 30 mm calibration marks remain legible. Printed puzzle cards use a 20 mm grid at 100% scale.

## Regeneration

- Run `npm run export:rulebooks` to build the four HTML files from the two Markdown sources. Python 3 uses Node to read the shared card geometry and generate the diagrams. The comments in the Markdown mark columns and diagram positions.
- Run `WONGO_CHROMIUM_PATH=/path/to/chromium npm run export:rulebook-pdfs` to regenerate the printable editions. Omit the variable for a normal Playwright Chromium installation. Set `WONGO_RULEBOOK_EDITION=tacustav-2026` for just the two Tačustav PDFs. The export checks page count and footer clearances.
- Run `python3 scripts/export-qr-codes.py` only when QR links change. This requires the Python qrcode package. Local fonts in `public/fonts/` carry their OFL licences.
- To update both covers, use the checked-in print kit or regenerate it with `npm run generate:print-kit`. Run `bash scripts/render-tacustav-cover.sh` with Blender 4.3, Poppler (`pdftoppm`) and ImageMagick installed. The script also exports the two Pat a Mat portraits. Rebuild the rulebook PDFs afterwards.
- Run `npm test`, `npm run build` and `npm run test:browser` with the same Chromium configuration. Verify the QR codes against the edition links above.

## Source-photo integrity

The following SHA-256 values pin the original uploaded JPEG bytes (no cropping or recompression of the source files):

- `crew-poster.jpg`: `e58c5b05471f11b30d2c983f2e509c16ccd0f679ec089bad69a3fd0841ca62a0`
- `dog-poster.jpg`: `e887e33b10c91ea8bae09a3e5d9b320d38461643d3138e55487f65ae1ddf689f`
- `finisher-poster.jpg`: `832a98ffcc2be0e63ef4ac6ee59893af3c86baf1d15ac7810f83062a3946be11`
