# GlyphLab product and technical specification

Status: implemented browser studio, including the craft-renderer and glyph-movie round, July 15, 2026.

## 1. Product thesis

GlyphLab is one coherent image-to-glyph studio, not a collection of unrelated converters. A user imports a source once, tunes one shared visual pipeline, switches freely among text-art languages, drives that pipeline across a whole animation, and chooses between editable text and visually exact output.

The defining promise is: **private input, live transformation, honest output fidelity**. Every source is decoded and sampled on the device, nothing is uploaded, and the instrument that scores fidelity is candid about what it does and does not measure.

## 2. Goals and non-goals

### Goals

- Turn a still, an animation, a video, a live camera feed, or typed text into recognizable ASCII, contour, Unicode shade, Braille, halftone, terminal-pixel, emoji, custom-character, or optical-dither artwork in under one interaction cycle.
- Turn a source into a buildable craft object - LEGO plate mosaic, Perler beads, cross-stitch, knitting chart, or Minecraft blocks - with a verified physical palette, a printable pattern chart, a bill of materials, and true physical dimensions.
- Export any animation as a self-playing terminal script, an asciinema `.cast` recording, or a single-file HTML player, in addition to WebM and GIF.
- Keep all pixel data local to the browser.
- Make every advertised mode algorithmically distinct.
- Share one source and tone state across modes, and one tone pipeline across every frame of an animation.
- Export from the same canonical document shown in preview, including motion export to WebM and GIF.
- Give the user a studio: undo/redo, a style gallery, named presets, per-mode memory, autosave, and shareable settings links that never carry pixels.
- Make Apple Messages output explicit about wrap risk and exact-image fallback.
- Work at phone, tablet, laptop, and wide desktop sizes with full keyboard access and readable, WCAG AA contrast on informative text.

### Non-goals for this release

- Cloud storage, accounts, publishing, or server-side processing.
- Remote URL ingestion, because it complicates privacy and canvas origin cleanliness.
- Recording the live camera feed to a motion file; live capture renders and stills-export only.
- A promise that editable text has pixel-identical layout in third-party apps.
- Semantic Braille translation; Braille glyphs are used as an 8-dot graphics encoding.

## 3. Primary workflow

1. The app opens with a useful local demo so every control is immediately testable, restoring the last autosaved settings (a share link in the URL overrides them).
2. The user brings in a source: drop, choose, or paste a still; drop an animated image or a video; start the camera; or type a banner.
3. Stills are validated, decoded with EXIF orientation, and capped at 1,400 px on the longest side. Animation and video frames pass through the same cap, one frame at a time.
4. ASCII renders by default. The user changes render language without re-importing, and each mode restores the last settings it was used with.
5. Shared controls update exposure, contrast, gamma, edge signal, resolution, dither, auto-levels, color, and inversion, applied identically to every frame.
6. Mode-specific controls appear only where meaningful: block subcell detail, ASCII/Custom structure mapping, Braille threshold, custom ramp, palette selection, source-color saturation, and the cross-stitch aida count. Craft modes add a bill-of-materials panel and physical-size readout.
7. For animation, a transport plays, loops, scrubs, and steps the timeline; the fidelity meter and every export reflect the current frame.
8. The user optionally chooses an iPhone Messages target, applies a style from the gallery, saves a named preset, or copies a settings share link.
9. The user copies editable text, rich HTML, or a pixel-exact PNG; downloads TXT/PNG/SVG/ANSI/HTML/Markdown; for a craft mode, downloads a pattern chart (HTML or SVG), a BrickLink XML (LEGO), or an `.mcfunction` (Minecraft); or, for animation, exports a WebM, an animated GIF, or a glyph movie (terminal script, asciinema cast, or HTML player).

## 4. Render languages

Fourteen modes share the pipeline, grouped in the picker as Text signal, Block signal, and Craft patterns. Blocks gains a Detail selector; ASCII and Custom gain a Mapping toggle; Cross-stitch gains an aida-count selector.

| Mode | Cell model | Mapping | Default |
| --- | --- | --- | --- |
| ASCII | one sample per cell | perceived luminance into ` .,:;irsXA253hMHGS#9B&@` | 72 columns, no dither, density |
| Contour | Sobel magnitude and orientation per cell | edge cells map angle buckets to `-` `\` `|` `/` with `+` junctions; sub-threshold cells fall to a faint ` .:` fill | 88 columns, edge signal raised |
| Blocks | one sample per cell, or a subcell grid | Unicode ` ░▒▓█` density ramp; Detail 2x2 uses quadrant block glyphs, Detail 2x3 uses U+1FB00 sextants | 64 columns, Bayer, Detail 1x1 |
| Braille | eight samples per cell in a 2x4 grid | dithered value thresholded per dot into U+2800-U+28FF | 64 columns, Floyd-Steinberg |
| Halftone | one sample per cell against a clustered-dot screen | 8x8 45-degree ordered matrix into a ` ·•●█` dot-size ramp | 84 columns, mono |
| Pixels | two stacked samples per cell (columns x rows*2) | U+2580 upper half block; foreground = top sample color, background = bottom sample color | 100 columns, source color |
| Emoji | one color sample per cell | nearest emoji tile by OKLab distance | 28 columns, source color |
| Custom | one sample per cell | user-supplied grapheme ramp, dark to light | 64 columns, density |
| Illusion | one sample per cell plus edge blend | sparse `  ·:+x#█` ramp with ordered dither forced on when none is selected | 72 columns, Bayer, high contrast |
| LEGO | one sample per cell, OKLab-matched to the plate palette | U+2588 full block in the matched color; canvas stud painter | 48 columns, source color |
| Perler | one sample per cell, matched to the midi-bead palette | U+2588 full block; canvas bead-donut painter | 58 columns, source color |
| Cross-stitch | one sample per cell, matched to the DMC floss subset | U+2588 full block; canvas X painter over aida cloth | 90 columns, source color, 14-count aida |
| Knitting | one sample per cell, matched to the yarn palette | U+2588 full block; canvas V painter, gauge cell aspect | 60 columns, source color |
| Minecraft | one sample per cell, matched to the block palette | U+2588 full block; canvas shaded-block painter | 64 columns, source color |

Terminal pixels: the cell holds two stacked samples. It samples at columns x (rows x 2) and emits U+2580 (upper half block) with foreground set to the top sample's color and background to the bottom sample's, so one character row shows two pixels and vertical resolution doubles against the other block modes at the same column count. Color modes: source (default) and palette read the continuous adjusted color; mono thresholds a dithered luminance grid into the foreground/background pair; duotone mixes the tone between the two chosen colors. It is the recommended profile for glyph movies.

The craft family (LEGO, Perler, cross-stitch, knitting, Minecraft) shares one renderer. Each cell is quantized to the craft's verified physical palette by OKLab distance, drawn as a U+2588 full block in the matched color, and previewed on canvas through a per-craft cell painter - a studded plate, a bead donut, an X of floss over aida cloth, a knit V, or a shaded block - rather than the DOM span grid. Every craft palette carries the real ordering code a builder buys by, and each render stores that code, the counts, the grid, the drawn cell aspect, and the physical size in a per-render craft report (`CraftReport`) that feeds the bill of materials and every craft export. The preview matches the printed chart geometry because both honor the same `cellAspect` (square studs, beads, blocks, and full crosses; the knit gauge ratio for knitting), so the chart is the authoritative build reference and the preview does not lie about proportions.

Craft palettes and physical size (`craft-palettes.ts` is the single source of truth; provenance is cited per palette, the hex values are on-screen approximations, and the `code` is the authoritative ordering value):

- LEGO: 45 solid 1x1 plate colors (part 3024); `code` = BrickLink color id, hex from Rebrickable's `colors.csv`. Cell = 8.0 mm plate, so size = columns/rows x 8.0 mm. Caveat: no single canonical RGB exists for a LEGO color (LEGO, LDraw, BrickLink, and Rebrickable each publish slightly different hex), so the BrickLink id, not the hex, is load-bearing.
- Perler: 50 Hama/Perler midi colors; `code` = Perler product SKU, hex from a community-measured dataset. Cell = 5.0 mm bead; the chart marks 29x29-peg pegboard panel splits.
- Cross-stitch: a 125-color DMC floss subset; `code` = DMC floss number. Size is aida-count driven at cells/count inches, selectable 11/14/16/18 (default 14). One distinct chart symbol per used color.
- Knitting: 26 yarn shades; `code` = shade name, hex = exact W3C CSS named colors (representative, not brand-exact, because no maker publishes machine-readable yarn hex). Gauge is 20 stitches x 26 rows / 10 cm, so a stitch is wider than tall; the drawn cell aspect (rows/stitches = 1.3) keeps a square source square across preview, chart, and reported size.
- Minecraft: 32 blocks - 16 wool + 16 terracotta, Java 1.13+ flattened ids, hex = the game's canonical map base colors. Concrete is deliberately excluded from matching: every concrete block shares a byte-identical map base color with its same-dye wool, so it is unreachable in a nearest-color match; a builder can substitute the same-dye concrete for any wool id at no color cost. One block = one cubic metre.

Blocks subcell detail: at Detail 2x2 the cell is sampled as a 2x2 subgrid and each subcell's thresholded ink selects one of the sixteen quadrant block glyphs; at Detail 2x3 it is sampled as a 2x3 subgrid selecting a U+1FB00-1FB3B sextant (the four patterns already covered by space, left half, right half, and full block reuse those glyphs). Cell color is the mean of the subgrid. Subcell rendering respects the active dither.

ASCII and Custom structure mapping: with Mapping set to Structure, glyphs are chosen by shape rather than by a single luminance step. See section 5.

## 5. Structure mapping

Structure mapping is the depth piece for ASCII and Custom. The active ramp is rasterized once into a glyph atlas: each glyph is drawn on a canvas at the studio monospace font and reduced to a normalized 6x12 ink-coverage grid, supersampled 3x and affine-rescaled so overall font darkness cancels out. Each output cell is then sampled at the same 6x12 subgrid, adjusted by the shared tone controls, and matched to the glyph minimizing a center-weighted mean-squared error against the atlas coverage plus a smaller mean-density prior that breaks near-ties toward a tonally appropriate glyph. The convention is positive-polarity: a bright source region resolves to a dense glyph, exactly as the density ramp does, so structure mapping is a sibling of density mapping and not an inverted image. The atlas is cached per charset, cell size, and font, under a bounded cache. Match quality depends on the browser's own font rasterization, so results vary with the installed monospace font; where no canvas exists (Node, or an unsupported context) the renderer falls back to density mapping rather than throwing.

## 6. Image pipeline

### Decode and memory

- Inputs: PNG, JPEG, WebP, and the first decodable frame of a static-treated GIF through the native file decoder; animated GIF, WebP, and APNG through the WebCodecs `ImageDecoder`; video files through a muted `<video>` element.
- Reject non-images and encoded image files above 20 MB, animated image files above the same 20 MB cap, and video files above 80 MB, each with an adjacent error.
- Decode stills with `createImageBitmap(file, { imageOrientation: "from-image" })`.
- Scale directly to at most 1,400 px on the long edge, avoiding a second full-resolution canvas, for every source and every frame.
- Close the `ImageBitmap` after drawing and revoke object URLs after replacement or download.
- Composite transparent pixels against the chosen output background during sampling.

### Sampling and tone

- Output rows are `round(sourceHeight / sourceWidth x columns x aspectCorrection)`.
- The aspect correction is tuned for monospaced text cells and for near-square emoji.
- Each logical sample is an area mean of the corresponding source rectangle.
- sRGB channels are linearized at 0.04045, combined as `Y = 0.2126R + 0.7152G + 0.0722B`, then encoded back to a perceptual display value for ramp mapping.
- Contrast is centered around 0.5, exposure is additive, gamma is applied once, and inversion happens after tone mapping.
- Edge signal is a Sobel magnitude blended with adjusted luminance.
- Auto-levels, off by default, applies a histogram equalization on the luminance channel before the tone controls; a degenerate flat input is left unchanged rather than driven to black.

### Dithering

The dither family is a single kernel-driven implementation:

- Ordered: Bayer uses the standard 4x4 threshold order; blue-noise uses a precomputed 16x16 void-and-cluster matrix for an even, low-clumping screen. Both offset luminance relative to the number of available ramp levels.
- Error diffusion: Floyd-Steinberg, Atkinson, Jarvis-Judice-Ninke, Stucki, Sierra, and Burkes share one diffusion routine over a published tap table. Scanning is deterministic, left-to-right and top-to-bottom, with bounds clipped.
- Illusion mode forces an ordered dither when the user leaves dither at none.

### Braille packing

Within each 2x4 sample cell, the dithered value at each dot is compared against the Braille threshold, so the threshold is effective under every dither. Set bit values:

```text
0x01  0x08
0x02  0x10
0x04  0x20
0x40  0x80
```

The output glyph is `String.fromCodePoint(0x2800 + bits)`.

### Color

Four color modes share the sampler: mono paints the foreground; source uses the sampled RGB; duotone mixes background to foreground by luminance; palette quantizes each cell to a selected palette (terminal 16, xterm 256, Game Boy, CGA, pop-art) by OKLab nearest-color. The xterm 256 mapping uses exact cube and gray math (16-231 cube, 232-255 grays), so ANSI 256 and 16 exports emit only legal indices.

### Two-color cells

`GlyphCell` carries an optional `background`. When a renderer sets it - only terminal pixels does today - the DOM preview span, the canvas rasterizer's cell fill, the HTML export spans, the SVG chart and export rects, and the ANSI export all honor it, ANSI emitting `48;2;r;g;b` (or the per-profile quantized `48;5` background and a `49` reset) alongside the `38;2` foreground. When `background` is absent, every destination is byte-identical to the single-color behavior, so the field is purely additive and no existing renderer changes.

## 7. Motion pipeline

### Sources and transport

Animated images and video files both resolve to a list of source frames with per-frame durations. Animated ingest decodes up to 240 frames via `ImageDecoder`, falling back to the single-frame still path with an honest status where the browser lacks WebCodecs. Video ingest extracts frames deterministically by stepping `currentTime` and awaiting `seeked` rather than playing in real time, at a user-facing default of 8 fps (max 15) and up to 240 frames; the element is muted and never plays audio. The transport plays, pauses, loops, scrubs, and steps against a pure playback clock (`src/lib/animation.ts`) that maps elapsed wall-clock time onto a frame index. Rendered frames are cached per frame index and the cache is invalidated whenever the source or settings change, so scrubbing and playback do not re-render the whole clip.

### Live camera

The live camera samples a `getUserMedia` stream into an offscreen canvas on `requestAnimationFrame`, mirrored horizontally. Frames never leave the device, and stopping the camera releases every media track so the hardware indicator turns off. Columns are capped at 100 during live capture to keep each frame inside a frame budget; the UI clamps its slider accordingly.

### Frame caps and export honesty

Animated images and video are capped at 240 frames; live capture is capped at 100 columns. Motion export is available for frame-list animations only. The live camera renders and exports stills but cannot be recorded to a motion file in this release, and the UI says so.

- WebM: a canvas capture stream is advanced manually, one painted frame at a time held for its own duration, and encoded through `MediaRecorder` with the first supported codec (VP9, then VP8, then generic WebM). This is a re-encode, not a lossless copy, and is feature-detected with a graceful error where unsupported.
- GIF: each frame is rasterized, read back, and quantized to its own palette of up to 256 colors through `gifenc`, then written with its per-frame delay. The 256-color-per-frame quantization is stated in the UI. The exported frame count matches the capped source.

### Glyph movies

Any frame-list animation (not the live camera) also exports as three self-contained motion artifacts beside WebM and GIF, all built by pure string modules from the same pre-rendered frames and per-frame durations:

- Terminal script (`glyphlab-movie.sh`): POSIX `/bin/sh` that embeds each frame as an ANSI string in the active export profile (truecolor, 256, or 16), opens the alternate screen and hides the cursor through printf octal escapes, sleeps each frame for its real duration, optionally loops, and restores the terminal through a `trap` on EXIT/INT/TERM. `GLYPHLAB_FAST=1` skips every sleep so the script can run headlessly in a test. Each frame is single-quote-escaped so hostile frame content cannot break out of the script.
- asciinema cast (`.cast`): v2 JSONL - a `{ version: 2, width, height }` header line, then `[time, "o", data]` events at cumulative, strictly increasing timestamps (forced at least 1 ms apart so a zero-duration frame cannot duplicate a timestamp), each prefixed with a clear-and-home and converted to CRLF row breaks for raw mode.
- HTML player: a single `.html` embedding the frames as run-length colored spans with a JS clock that honors per-frame durations and offers play, pause, loop, scrub, and arrow-key stepping. Frame payloads are neutralized against `</` and `<!--` so no frame can escape the script element, and the UI previews the file's estimated byte size before download.

Caps: 240 frames and 140 columns (the cast and the HTML player enforce the column cap). The builders throw past a cap and the UI disables the affected button with a note. Terminal pixels is the recommended render mode for glyph movies and the UI says so.

## 8. Studio state

The studio keeps working state without ever persisting pixels.

- History: a generic undo/redo store with coalescing (rapid changes to the same settings key merge) and a capacity of 100. Keyboard: mod+Z and mod+shift+Z (or mod+Y).
- Style gallery: eight curated looks, each a settings patch chosen to exercise a distinct combination of mode, mapping, subcell, dither, auto-levels, and color, with live thumbnails rendered from the current source.
- Named presets: saved to `localStorage` under a versioned, schema-checked key, overwrite-by-name, and capped at 100 entries. Storage failures degrade to a status message rather than an error.
- Per-mode memory: switching modes remembers the settings last used with the previous mode and restores the settings last used with the newly selected one, falling back to that mode's defaults.
- Session autosave: settings only, never image data, so a reload restores the workbench.
- Share links: settings are encoded compactly into `location.hash` as base64url JSON with short keys. The link carries settings only and never any pixels. Copying a link is a local operation.

Privacy and safety of loaded settings: every settings object arriving from a preset, the session, or a share link is normalized to a complete, valid `RenderSettings` and sanitized at the store boundary. Unknown modes, dithers, palettes, mappings, and subcell values fall back to defaults, so an unknown mode can never reach the renderer registry; the mode whitelist derives from the engine's runtime const arrays (`GLYPH_MODES`, `CRAFT_IDS`), so the six new modes join it automatically and enum checks cannot drift. Numeric fields clamp to range, columns clamp to a per-mode ceiling (52 for emoji, 96 for LEGO and Minecraft, 116 for Perler, 120 for knitting, 160 for cross-stitch and every remaining mode, tighter still under a live source), the cross-stitch aida count is whitelisted to 11/14/16/18, the custom ramp caps at 64 graphemes, and a malformed share hash is ignored with a status note instead of crashing.

## 9. The fidelity instrument

The fidelity meter reports how faithfully the rendered art tracks the tone of the source. It takes a fresh source luminance sample at the artwork's exact grid and settings, then Pearson-correlates the per-cell source luminance against the artwork's per-cell luminance. The positive part of that correlation is scaled to 0-100 with a qualitative label.

- What it measures: tone tracking. Identical tone reads 100. An inverted rendering reads near 0, by design, because inverted art does not represent the source tone even though it may be recognizable. Uncorrelated output reads 0.
- What it does not measure: legibility, glyph-choice quality, structural resemblance, or color match. It is a single tone-correlation number, not a perceptual score.
- Flat inputs: correlation is mathematically undefined when a field has no variance. This is given an explicit, defined convention (both fields flat reads 100, one field flat reads 0) and flagged as not a real measurement, so the meter can be honest rather than silently returning a misleading number.
- Emoji caveat: emoji cells encode color, not a luminance ramp, so the meter carries a per-mode caveat for emoji.
- Craft caveat: a craft render stores the quantized palette color's luminance, not the source sample's, so the meter honestly reflects quantization loss. A saturated photo forced into a small physical palette scores below 100 rather than the structural 100 a non-inverted craft render would otherwise always report.

## 10. Messages-safe behavior

Apple does not publish a stable web contract for Messages bubble width, whitespace normalization, destination font metrics, or emoji advance. GlyphLab therefore exposes a forecast, not a guarantee.

- Profiles use conservative content widths of 220, 260, and 300 CSS px for compact, standard, and wide iPhones.
- Measurement uses `17px -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui` and keeps a 10% reserve.
- The resolution preset is computed from the widest glyph in the active mode rather than a universal character count.
- Finished rows are measured as full strings. If any exceeds the reserve, the UI shows the estimated excess and a corrective action.
- Text export removes trailing spaces and replaces layout spaces with U+2800 Braille blank (or a visible emoji placeholder for emoji mode) to reduce trimming and collapse risk.
- Exact PNG copy is presented next to text copy and is the fidelity-safe recommendation.
- Required release validation: paste draft, send, receive, and copy back on at least one compact and one wide iPhone, at default and enlarged Dynamic Type.

## 11. Canonical data and exports

`GlyphArtwork` contains rows of `{ char, color, luminance, background? }`, source aspect, column count, row count, an optional drawn `cellAspect`, and an optional `craft` report. This single object feeds every destination:

- DOM preview with per-cell color, and a shared canvas rasterizer for live and animated playback;
- plain UTF-8 text and Messages-safe text;
- rich clipboard as a single `ClipboardItem` carrying `text/html` and a `text/plain` fallback;
- a standalone HTML file with run-length-merged colored spans, inline CSS, and escaped output;
- a Markdown fenced code block whose fence grows past any backtick run in the art;
- 24-bit ANSI, plus xterm 256, ANSI 16, and mono profiles, each with an explicit per-line reset and only legal color indices;
- SVG with escaped glyph text and explicit cell positions;
- deterministic PNG canvas rendering at 1x, 2x, or 4x scale, with an optional transparent background;
- a per-cell background wherever a cell carries one - DOM preview, canvas raster, HTML spans, SVG rects, and ANSI `48;2`/`48;5` with a `49` reset - used today by terminal pixels;
- WebM and animated GIF for frame-list animations, plus glyph movies for the same sources: a self-playing terminal script, an asciinema `.cast`, and a single-file HTML player (section 7).

Craft renders (LEGO, Perler, cross-stitch, knitting, Minecraft) add their own physical exports, all driven by the render's `CraftReport`:

- a pattern chart as standalone print-ready HTML or downloadable SVG - a symbol/color grid with bold 10-cell rulers and edge numbers, a legend of every used color (swatch, name, ordering code, count, plus a distinct symbol for cross-stitch), a physical-size line, a per-craft footer note, and an `@media print` stylesheet;
- a bill-of-materials panel showing physical size, total pieces in the craft's unit, and every used color with its swatch, name, ordering code, and count. Counts sum exactly to columns x rows;
- for cross-stitch, one distinct chart symbol per used color: a single ASCII glyph for the first 45 colors (look-alike traps excluded), and a unique two-glyph pair beyond that, so every one of the 125 flosses keeps a distinct symbol;
- a BrickLink Wanted List XML for LEGO in the documented mass-upload format (`INVENTORY` root; `ITEMTYPE=P`, `ITEMID=3024` for a 1x1 plate, `COLOR` = BrickLink color id, `MINQTY` = count, `CONDITION=N`);
- a `glyphlab.mcfunction` for Minecraft: one `setblock` per cell building a vertical wall facing the player, centered on the player's x and running from the top row down to y = 1, block ids from the verified palette. Columns are bounded to 96 by the settings guard, and rows (which derive from the source aspect and are uncapped) crop to the top 96 with an honest header comment when a tall grid overflows the 96x96 cap.

All color values written into an export are sanitized to a hex or `rgb()` shape so a hostile value cannot leak into markup. Object URLs are revoked after replacement or download. PNG export uses a chosen fixed scale rather than device pixel ratio.

## 12. Responsive and accessible UI

- Wide desktop: source and modes, preview, and treatment and export form a three-column workbench.
- Tablet: source and modes stack above the preview and controls.
- Phone: a compact mode chooser, a horizontally contained art surface, then full-width controls.
- All controls are native inputs, buttons, and selects with visible focus; mode selection uses a native radio group; icon-only interactive controls are not used.
- Informative text meets WCAG AA contrast against its surface.
- Errors render beside the failed source or export action; status changes use one polite live region.
- The generated artwork exposes a dimensional accessible label; the source retains descriptive alt text.
- Keyboard shortcuts: 1-9 select the first nine modes, mod+Z and mod+shift+Z (or mod+Y) undo and redo, space plays and pauses when a timeline is present, and left/right arrows scrub the focused timeline. They are listed in the about panel.
- No forced or decorative animation, no gradients, no glow affordances, and no full-viewport fixed surfaces. The single permitted motion is a short dialog-open keyframe.

## 13. Acceptance criteria

- All fourteen modes, plus block quadrant and sextant detail and ASCII/Custom structure mapping, produce distinct, recognizable output from the built-in face fixture.
- Black and white fixtures map to the expected ramp endpoints; a full 2x4 white Braille sample maps to U+28FF and a black sample to U+2800.
- Every dither path (ordered and error-diffusion) is deterministic, and the Braille threshold is effective under all of them.
- Custom ramps preserve Unicode grapheme clusters where `Intl.Segmenter` exists.
- A dropped animated image plays in the preview with working scrub and step, and exports a WebM and a GIF whose frame counts match the capped source.
- Video ingest is deterministic and rejects files over 80 MB; animated and still image ingest rejects files over 20 MB.
- The camera flow works or degrades to a clear denied or unavailable state, and stopping it releases all tracks.
- Banner text renders through every mode.
- Undo and redo restore exact settings; named presets persist across reload.
- A share URL round-trips every setting; a hostile hash cannot crash the app, and settings loaded from a preset, session, or link are clamped rather than trusted.
- The fidelity score reads 100 on an identity fixture and near 0 on an inverted fixture.
- Copy text, rich HTML, and PNG succeed from a user gesture in a secure context; downloaded TXT, SVG, ANSI, HTML, and PNG are non-empty and open in their target viewer.
- An iPhone target either passes the measured reserve or clearly warns.
- Terminal pixels emits `48;2` background sequences in its ANSI export and doubles vertical resolution against Blocks at the same column count.
- Every craft cell resolves to a palette member, and a craft render's bill-of-materials counts sum exactly to columns x rows.
- A craft pattern chart opens standalone with 10-cell rulers, one legend row per used color, and the physical-size string; the cross-stitch chart assigns one distinct symbol per used color.
- The Minecraft function emits one `setblock` per emitted cell with only verified block ids and caps at 96x96; the BrickLink XML validates as a Wanted List of part 3024 plates by color.
- `glyphlab-movie.sh` run under bash with `GLYPHLAB_FAST=1` exits 0 and emits every frame; the `.cast` parses as JSONL with strictly increasing timestamps; the HTML player scrubs; movie exports respect the 240-frame and 140-column caps.
- 390x844 and 1440x900 viewports expose all workflow stages without a clipped horizontal application layout.
- TypeScript build, lint, unit tests, dependency audit, and a real-browser pass over every source, mode, and export complete without console errors.

## 14. Future work

- A Web Worker and `OffscreenCanvas` render path, revisited if live capture or a dense craft render measures over a frame budget at cap.
- Crop, fit, and pan controls on the source.
- Recording the live camera feed to a WebM or GIF.
- Offline PWA install.
- A calibrated emoji sprite atlas with true feature matching, replacing the current curated OKLab palette approximation.
- Device-calibrated Messages profiles and a share-sheet path using `navigator.share({ files })`.
- Capability-descriptor refactors so per-mode UI and sub-mode dispatch derive from one registry rather than scattered conditionals.
- Stud.io export and yarn-brand-specific palettes; the full DMC 454-color set (a 125-floss subset ships today) and the full LEGO and Perler brand catalogs.
- mcstructure and litematica binary formats, and physical cost estimation for craft builds.
</content>
