# Physical Wongo printing

The cube pitch is **20 mm**. Models use a **0.5 mm 45-degree chamfer on every voxel**. Shared joining faces are fused; shallow valleys make the voxel seams visible. Do not combine these pieces with the former 15 mm cards. The logical lattice, piece IDs, handedness and published puzzle meanings are unchanged.

## Default D6 cards (210 × 100 mm)

[Download the printed deck](/public/downloads/puzzles/Wongo-210x100-48-harkov.pdf). Print the 96 landscape pages at 100% on 48 sheets of 450 × 320 mm, 250 gsm stock. Use short-edge duplex. Check the 40 mm guides and cut at the crop marks for six cards per sheet, 288 in total. Keep this supplied PDF unchanged when regenerating the A6 files.

### Card holders

Use two holders per box. The [Bambu Studio project](../public/downloads/card-holders/Wongo-210x100-4-P1S-SUNLU-Matte-PETG.3mf) prints four upright on one P1S plate. Each holder measures 214.4 × 37.4 × 100 mm outside, with a 212 × 35 mm opening for a 32 mm stack. The walls and base are 1.2 mm thick.

Open as a project and slice for a 0.4 mm nozzle and textured PEI plate. The SUNLU High Speed Matte PETG starting profile uses a 250 °C nozzle, 75 °C bed, 16 mm³/s flow limit and 0.16–0.28 mm variable layers without supports. Bambu Studio estimated 6 h 47 min and 303 g for all four. Physical fit and filament settings remain untested.

For a different printer, use the [single-holder STL](../public/downloads/card-holders/Wongo-210x100-single.stl). To regenerate it from the [OpenSCAD source](../public/downloads/card-holders/Wongo-210x100.scad), run the following in `public/downloads/card-holders`.

```sh
openscad --export-format binstl -D copies=1 -o Wongo-210x100-single.stl Wongo-210x100.scad
```

## Alternate A6 deck

Download `/downloads/puzzles/wongo-d6-20mm.pdf` or its Slovak HTML companion. The file has **72 portrait pages on 36 duplex sheets of 250 gsm, 320 × 450 mm stock**, producing **288 double-sided A6 cards in 36 packs of eight**. Every card side has one footprint and six distinct die-selected piece lists. The pack contains 3,456 assignments drawn from **902 different independently verified puzzles**. The full original 1,000-puzzle single-card catalogue is retained separately at `/downloads/puzzles/wongo-20mm-duplex.pdf` and in the app.

Print one PDF page per side at **100% / actual size** with **long-edge duplex**. On a proof sheet, measure the 40 mm guide and check the front and back card IDs against the light. The eight 148 × 105 mm cards form a centered 296 × 420 mm block. Crop ticks for all eight cuts and the scale sit in the waste. From the left cut at 12, 160 and 308 mm, and from the top at 15, 120, 225, 330 and 435 mm. The columns swap on the back of each row. Each D6 sheet is one eight-card pack. Stand the trimmed cards on their 148 mm edge for 10 mm of clearance inside the 115 mm-high box. Two identical decks require 72 sheets plus any proofs.

Use a single common difficulty and one shared D6 roll. For 2–4 players, select cards only from one four-card block A or B in one pack and use 40 pieces. For 5–8 use one eight-card pack and the 80-piece pool. Never freely mix packs or blocks with 40 pieces, or mix difficulty sides. All six rolls are inventory-checked for every supported player count. The game runs entirely on physical cards; the website is optional for solutions and practice.

## Bambu P1S default

Open the four colour projects in `public/downloads/bambu/` as projects, not geometry only. Use a standard 0.4 mm nozzle, 0.10 mm layers including the first layer, 3 walls, **5% gyroid**, 8 top/bottom layers with 0.8 mm minimum thickness, no supports/brim/prime tower and by-layer printing. Verify your actual plate and filament. The starting Textured PEI/PLA profile uses 220 °C nozzle, 55 °C bed and an 8 mm³/s volumetric limit. It derives from Generic PLA and is not manufacturer-certified or physically calibrated for Flashforge.

**Historical v1 figures below — re-slice the revised v2 models for current estimates.**

| Plate | Pieces | Filament | Estimated time |
| --- | ---: | ---: | ---: |
| Mango Yellow | 9 | 117.8 g | 6 h 53 min |
| Blue (072C) | 11 | 128.9 g | 7 h 30 min |
| Red | 10 | 124.2 g | 7 h 18 min |
| Mint Green | 10 | 123.0 g | 7 h 08 min |
| Total | 40 | 493.9 g | about 28 h 48 min |

Print all four once for 40 pieces, twice for 80 (**987.7 g, about 57 h 36 min**). These are Bambu Studio 02.08.02.61 predictions for the actual chamfered geometry, not measured print results. Allow extra filament for trials and failures; one kilogram per colour is ample. All four plates sliced successfully without user-facing warnings. Print representative pieces first and check fit, roofs, seam joints and handling.

## Minimum infill

No universally proven minimum exists for this exact geometry/material. **5% gyroid is our practical starting floor**, retaining 3 walls and 0.8 mm skins. Try 10% for a firmer feel or if the test print needs it. Three percent, zero infill and Lightning are experimental alternatives; successful slicing does not establish roof quality or impact resistance. See `docs/INFILL-RESEARCH.md`, raw `docs/infill-comparison.json` and final `docs/print-estimates.json`.

## Regeneration

`npm run generate:print-kit` regenerates chamfered STL/SCAD, frozen D6 data, plates, ZIP and both PDF/HTML catalogues offline. `npm run generate:dice-cards` groups footprints using only proper XY rotations, independently solves all alternatives and verifies every die result against each four-player block and eight-player pack. Original puzzle codes and D6 mappings are permanent. Pinned Bambu profile sources and their AGPL license live in `scripts/bambu-profiles/`.

Run `npm test`, `npm run build`, `npm run test:browser`, `npm run test:print` and `npm run generate:puzzles`; repeated generation must leave committed assets unchanged. Physical print testing remains necessary.

The expanded deck adds 547 verified `WD6` puzzles; the online library now contains 1,547 puzzles including the unchanged original 1,000 `W3` entries. Sets 01–12 and every existing code retain their meanings. New sets 13–36 add different six-choice card faces, with usage balancing to reduce repeated individual puzzles. The 3,456 printed assignments use 902 unique puzzles: individual puzzles still recur. Keep used packs aside for four nine-round games without reusing a card.

Already printed A6 sets 01–12? Print only `/downloads/puzzles/wongo-d6-expansion-13-36.pdf`: 48 pages on 24 duplex sheets of 320 × 450 mm stock. The full A6 deck uses 36 sheets. Sort by the prominent SADA / SET number, then block and card slot.

## Fit and central-bed revision (2026-10-31)

Only the inner slot of yellow U/Gate #04 changes: remove 0.15 mm per wall to widen its 20.00 mm opening to 20.30 mm. It provides 0.30 mm total clearance around an existing 20.00 mm tab. Exterior dimensions remain unchanged, and the other fifteen published STL models are byte-for-byte identical, so already printed pieces remain compatible. Do not scale whole pieces. Print one Gate #04 trial to confirm real printer fit.

All four P1S plates use compact packing centered at (128,128), at least 6 mm gaps, and a maximum 200 mm group span. Only positions/orientations change on the blue, red and green plates. All published cards and puzzle codes remain valid. Previous filament/time estimates describe the original geometry/layout and are historical; re-slice these projects for current numbers.

## Shape nesting revision v3 (2026-10-31)

The updated ZIP and all four 3MF files use full projected voxel footprints, including upper layers, rather than rectangular bounding boxes. Four proper XY rotations allow empty footprint regions to interleave. The group stays centered at (128,128), with at least 6 mm conservative projected clearance and no change to the bed-facing orientation.

| Colour | Previous span | Nested span | Bounding area reduction |
| --- | --- | --- | --- |
| Yellow | 172 × 152 mm | 152 × 138 mm | 19.8% |
| Blue | 172 × 178 mm | 164 × 170 mm | 8.9% |
| Red | 132 × 178 mm | 158 × 138 mm | 7.2% |
| Green | 172 × 178 mm | 152 × 158 mm | 21.6% |

These are deterministic heuristic layouts, not a proof of global optimality. Clearance checks independently reconstruct all rotated projections from the print voxel data. Exported 3MF triangle coordinates were also checked against the original STLs under the recorded proper rotations and translations. No STL, puzzle, print profile or inventory changes are included. Re-slice for current estimates. Preview: `nested-plates.png`.

Run `python3 scripts/verify-plate-meshes.py` to check the 40 exported 3MF mesh instances against the original STL triangles, allowing only each recorded proper XY rotation and translation.
