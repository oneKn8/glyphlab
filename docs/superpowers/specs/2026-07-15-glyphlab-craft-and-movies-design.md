# GlyphLab round 2: craft renderers and glyph movies

Date: 2026-07-15 (daytime round). Status: approved for autonomous one-shot build (owner directive with
screenshots; roster = his list plus my extensions). Baseline: d70481d (266 tests, all gates green).

## 1. Objective

Two new renderer families and a motion-export trio, all on the existing engine:

- **Craft family** - the artwork becomes a buildable physical object: LEGO mosaic, Perler beads,
  cross-stitch, knitting chart, Minecraft blocks. Not filters: each ships a real physical palette,
  a printable pattern chart, a bill of materials, and physical dimensions.
- **Terminal pixels** - the half-block technique (U+2580 with independent foreground and background
  color per cell) that doubles vertical resolution and gives true full-color terminal images; also
  upgrades ANSI export fidelity across the app.
- **Glyph movies** - any animation exports as: a self-playing terminal shell script, an asciinema
  .cast v2 recording, and a single-file HTML player. "Bad Apple in your terminal" is the acceptance
  test, literally.

## 2. Engine extension: two-color cells

`GlyphCell` gains optional `background?: string`. When present:
- DOM preview span gets backgroundColor;
- ANSI export emits 48;2;r;g;b alongside 38;2 (and per-profile quantized equivalents);
- HTML export emits span background;
- canvas raster fills the cell rect before drawing the glyph;
- SVG export emits a rect behind the text cell.
Absent means exactly today's behavior. All existing renderers keep background undefined.

## 3. New renderers (mode ids in parentheses)

- **Terminal pixels (`pixels`)**: sample at columns x (rows*2); each output cell is U+2580 upper
  half block with foreground = top sample color, background = bottom sample color. Color modes:
  source (default), palette (quantized through the active palette), mono/duotone degrade to
  luminance pairs. Aspect correction ~1.04 x the text value (cells are 2 stacked pixels).
- **Craft renderers** (`lego`, `perler`, `stitch`, `knit`, `mc`) share one core
  (`renderers/craft.ts`): quantize each cell's color to the craft's physical palette by OKLab
  distance, cell char is U+2588 full block with color = matched color (background unset), and the
  artwork carries a per-render `craftReport`: counts per palette entry, grid dims, physical size.
  Craft identity lives in `engine/craft-palettes.ts` metadata:
  - `lego`: verified LEGO 1x1 plate colors (BrickLink color names/ids), cell = 8.0 mm plate,
    stud-circle canvas painter, BOM lists plate counts per color.
  - `perler`: Hama/Perler midi palette, cell = 5.0 mm bead, donut canvas painter, BOM in beads,
    29x29 pegboard panel boundaries in the chart.
  - `stitch`: curated DMC floss subset (~120 common colors with floss codes), aida 14-count
    default (physical size = cells/14 inches, selectable 11/14/16/18), X canvas painter,
    chart uses a distinct symbol per color.
  - `knit`: curated yarn palette (~24), stitch aspect 0.78 (knit stitches are wider than tall),
    V canvas painter, chart numbered right-to-left on odd rows (real chart-reading convention).
  - `mc`: verified Minecraft block colors (16 wool + 16 concrete + 16 terracotta, Java 1.13+ ids),
    block canvas painter with subtle top-light shading, exports .mcfunction.
  Craft previews render on canvas via a per-craft cell painter plugged into the shared rasterizer
  (`raster.ts` gains an optional cellPainter). The DOM span grid is not used for craft modes.
- ALL palette color data must be researched and verified against real sources (BrickLink/Rebrickable
  color tables, Hama/Perler published charts, DMC conversion tables, Minecraft wiki map colors),
  cited in a source comment per palette. No guessed RGB values.

## 4. Craft exports

- **Pattern chart** (`exporters-craft.ts`): print-ready self-contained HTML (and SVG download):
  symbol/color grid with bold rulers every 10 cells, legend table (symbol, color swatch, name,
  code, count), physical dimensions line, per-craft footer notes (aida count, pegboard splits,
  knitting row direction arrows). @media print stylesheet.
- **Bill of materials**: UI panel for craft modes (top colors with counts, total pieces, physical
  size) computed from craftReport - the same data the chart embeds.
- **Minecraft function** (`mc` only): downloadable `glyphlab.mcfunction` - one `setblock` per cell
  building a vertical wall facing the player (~x z fixed, y = rows down to 1), capped at 96x96 with
  an honest note; block ids from the verified palette.
- **BrickLink wanted list** (`lego` only): XML in BrickLink's documented WANTED LIST format with
  1x1 plate part id 3024 and verified BrickLink color ids, if and only if the format verifies
  against real documentation during research; otherwise skip and say so.

## 5. Glyph movies (any animation source)

- **Terminal movie script** (`exporters-movie.ts`): downloadable `glyphlab-movie.sh` - POSIX shell,
  frames embedded as ANSI strings (profile select respected: truecolor/256/16), hide cursor + alt
  screen, per-frame sleep from real durations, loop flag, trap for clean exit, honors
  GLYPHLAB_FAST=1 (skip sleeps) so tests can run it headlessly. Runs with plain bash.
- **asciinema cast** : `.cast` in asciinema v2 format (JSONL: header {version:2,width,height},
  then [time, "o", data] events with cumulative timestamps and clear-screen prefixes). Verify the
  format against the published spec during research.
- **HTML movie player**: single self-contained .html embedding per-frame pre-rendered text with
  run-length colored spans, a JS clock honoring per-frame durations, play/pause/loop/scrub. Frame
  and size caps (<=140 cols, <=240 frames) with the file size shown before download.
- Movie exports live beside WebM/GIF in the motion export area; pixels mode is the recommended
  profile for them and the UI says so.

## 6. UI changes

- ModePicker regroups into labeled sections within one radiogroup: Text (ascii, contour, braille,
  custom, illusion), Blocks (blocks, halftone, pixels, emoji), Craft (lego, perler, stitch, knit,
  mc). 14 modes; number shortcuts stay 1-9 for the first nine.
- Craft modes: BOM/legend panel (replaces fidelity meter? No - fidelity stays, BOM panel added
  below preview header or right rail), physical-size readout, chart + craft-specific export
  buttons, aida-count select for stitch.
- Per-mode defaults for the six new modes in mode-defaults.ts (sane columns: lego 48, perler 58,
  stitch 90, knit 60, mc 64, pixels 100).
- Style gallery: consider swapping two looks for 'LEGO portrait' and 'Terminal pixels film still'
  only if the gallery stays at 8 total.
- Settings-guard: new modes join GLYPH_MODES automatically (arrays are the source of truth);
  maxColumnsForMode gains per-craft caps (mc 96, lego 96, perler 116, stitch 160, knit 120,
  pixels 160).

## 7. Acceptance criteria

- Each of the six new modes renders distinct, recognizable output from the face fixture; craft
  modes quantize to ONLY palette colors (test: every cell color is a member).
- BOM counts sum exactly to columns x rows for every craft render.
- Pattern chart HTML opens standalone, contains rulers, legend rows = used colors, physical size
  string; stitch chart has one distinct symbol per used color.
- .mcfunction line count = cells (+header comments), every block id in the verified set.
- glyphlab-movie.sh executed with bash + GLYPHLAB_FAST=1 exits 0 and emits every frame; .cast
  parses as JSONL with monotonically increasing timestamps; HTML player scrubs.
- Pixels mode ANSI export contains 48;2 background sequences; PNG/preview visually doubles
  vertical resolution vs blocks at same columns.
- All existing 266 tests keep passing; gates green; no console errors in the browser pass.

## 8. Cut / deferred for this round

Stud.io export, yarn-brand-specific palettes, DMC full 454-color set, mcstructure/litematica
binary formats, physical cost estimation, chart PDF generation (print CSS covers it).
