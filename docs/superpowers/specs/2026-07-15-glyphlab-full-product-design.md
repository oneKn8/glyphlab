# GlyphLab full-product design

Date: 2026-07-15. Status: approved for overnight autonomous build (owner pre-authorized).
Baseline: MVP commit 1810ab9 (lint clean, 11 tests green, build green, browser smoke verified).

## 1. Objective

Expand the working MVP into a full product in one session: the studio becomes dynamic (animated sources,
live camera, motion export), algorithmically deeper (structure-aware mapping, subcell renderers, a full
dither family, perceptual color), and a real studio (history, presets, share links, fidelity instrument),
while keeping every MVP promise: 100% client-side, private, honest fidelity, keyboard accessible.

Feature roster selected from a 47-candidate brainstorm scored by a 3-judge panel
(ranked data: scratchpad/ranked-features.json in the session scratchpad).

## 2. Product shape after this build

One shared pipeline, many sources, many languages, many destinations.

- Sources: still image (file/drop/paste), animated image (GIF/WebP/APNG), video file, live camera,
  banner text, built-in demos.
- Languages (8 mode cards): ASCII, Contour, Blocks, Braille, Halftone, Emoji, Custom, Illusion.
  Blocks gains a Detail selector (1x1 cells, 2x2 quadrants, 2x3 sextants). ASCII and Custom gain a
  Mapping toggle (Density | Structure).
- Motion: timeline transport (play/pause/loop/scrub/step, fps), all tone/mode controls apply to every
  frame, WebM recording, animated GIF export.
- Studio: undo/redo, curated style gallery with live thumbnails, named presets, per-mode memory,
  session autosave, shareable settings permalink (URL hash, no server).
- Instrument: fidelity score comparing rendered luminance to source luminance, with honest caveats.
- Exports: copy text / rich HTML / PNG; download TXT, PNG (1x/2x/4x, optional transparent), SVG,
  ANSI (truecolor/256/16/mono), HTML file, Markdown fence; WebM and GIF for animations.
- Product feel: about/privacy panel, refined empty states, status bar, keyboard shortcuts.

## 3. Feature specifications

### 3.1 Sources
- **Animated ingest** (`src/lib/sources/animated.ts`): WebCodecs `ImageDecoder` for image/gif,
  image/webp, image/apng (feature-detect `'ImageDecoder' in window`). Decode up to 240 frames,
  per-frame durations from `image.duration` (microseconds, fallback 100ms). Downscale each frame to
  the 1400px cap during draw. Fallback where unsupported: existing first-frame path plus a status note.
- **Video ingest** (`src/lib/sources/video.ts`): objectURL into a muted `<video preload="auto">`;
  deterministic extraction by stepping `currentTime` and awaiting `seeked`; user-set fps (default 8,
  max 15) and max 240 frames; progress callback; reject > 80MB files.
- **Live camera** (`src/lib/sources/camera.ts`): `getUserMedia({ video: { facingMode: 'user', width: 640 } })`,
  rAF sampling into an offscreen canvas at the engine grid size, mirrored horizontally; `stop()`
  releases all tracks; explicit UI states for requesting/denied/active; live column cap 100.
  Frames never leave the device; copy states this.
- **Banner** (`src/lib/sources/banner.ts`): text input rasterized on a canvas (IBM Plex Mono bold,
  tight fit, foreground on background), returned as ImageData through the normal pipeline. Multi-line
  support via `\n`. This is a source, not a mode.
- All animation-capable sources produce `GlyphAnimation { sourceFrames: ImageData[], durations: number[] }`.

### 3.2 Motion runtime
- `src/lib/animation.ts`: pure playback clock helpers (frame index from elapsed time against
  durations, loop wrap) with unit tests; no DOM.
- `src/lib/raster.ts`: `drawArtworkToCanvas(artwork, ctx, { background, scale })` shared by PNG
  export, live preview, recording. `renderArtworkCanvas` in exporters delegates to it.
- Playback strategy: rendered frames are cached per frame index in a Map invalidated when settings
  change; scrub/step renders on demand (single-frame render is fast); playback pre-renders ahead one
  frame. No bulk re-render freeze.
- **WebM recording** (`src/lib/exporters-motion.ts`): `canvas.captureStream()` + `MediaRecorder`,
  first supported of vp9/vp8 via `isTypeSupported`; for deterministic file export iterate frames on a
  timer matched to durations; also records live camera sessions. Feature-detected with graceful error.
- **GIF export** (same module): dependency `gifenc` (verify exact API against its README in
  node_modules before use). Per frame: raster to canvas, `getImageData`, `quantize(rgba, 256)`,
  `applyPalette`, `writeFrame` with per-frame delay; honest UI note about 256-color quantization.

### 3.3 Renderers and algorithms
- **Contour mode** (`renderers/contour.ts`): Sobel magnitude + orientation; cells above an edge
  threshold map angle buckets to directional glyphs (`-` `/` `|` `\` plus junction chars), other cells
  fall back to the density ramp at reduced weight. Deterministic, unit-tested on synthetic gradients.
- **Subcell renderers** (`renderers/subcell.ts`): quadrant 2x2 using U+2580, U+2584, U+2588, U+2596-259F
  set; sextant 2x3 using U+1FB00-1FB3B (Symbols for Legacy Computing). Sample at columns*2 x rows*2
  (or *3), threshold per subcell (respecting dither), pick the codepoint whose bit pattern matches,
  foreground/background from cell mean. Dispatched when mode is blocks and settings.subcell is not '1x1'.
- **Halftone mode** (`renderers/halftone.ts`): clustered-dot ordered matrix (classic 45-degree screen)
  mapping to a dot-size ramp; reads as print halftone.
- **Structure mapping** (`renderers/structural.ts`): the depth piece. `buildGlyphAtlas(chars, {w, h})`
  rasterizes each glyph once to a w x h (default 6x12) coverage grid via canvas (DOM), normalized.
  `renderStructural(image, settings, atlas)` samples each cell as the same subgrid and picks the glyph
  minimizing weighted MSE against the atlas (luminance-weighted center emphasis). Pure matching core is
  DOM-free and unit-tested with injected synthetic atlases; atlas build is browser-side and cached per
  (charset, fontsize). Available for ASCII and Custom via settings.mapping = 'structure'.
- **Dither family** (`engine/dither.ts`): add atkinson, jarvis, stucki, sierra, burkes error-diffusion
  kernels (data-driven kernel table, one implementation), plus blue-noise ordered dithering using a
  precomputed 16x16 void-and-cluster matrix constant. All deterministic, endpoint-tested.
- **Auto levels** (`engine/sampling.ts`): settings.autoLevels applies histogram equalization on the
  luminance channel before tone controls (256-bin CDF remap). Off by default; per-style-gallery use.
- **Color science** (`engine/color.ts`): sRGB to OKLab conversion; `nearestInPalette(rgb, palette)`
  by OKLab distance. Emoji renderer switches to OKLab matching. New colorMode 'palette' quantizes cell
  colors to a selected palette (terminal 16, xterm 256, plus 2-3 curated art palettes). xterm 256 cube
  math implemented exactly (16-231 cube, 232-255 grays).

### 3.4 Instrument
- **Fidelity score** (`src/lib/fidelity.ts`): Pearson correlation between the artwork's per-cell
  luminance matrix and a fresh source sample at identical grid/settings, scaled to 0-100 with a
  qualitative label. Pure, unit-tested (identical grids = 100; inverted = low; flat = defined edge case).
  UI shows it as a small meter with a plain-language explanation; per-mode caveat for emoji.

### 3.5 Studio state
- **History** (`src/lib/history.ts`): generic undo/redo store with coalescing (rapid changes to the
  same settings key within 400ms merge); capacity 100. Keyboard: mod+Z / mod+shift+Z.
- **Presets** (`src/lib/presets.ts`): curated STYLE_GALLERY (about 8 looks: name, description,
  settings patch) chosen to demonstrate breadth (e.g. newsprint halftone, terminal phosphor duotone,
  structure-mapped fine ASCII, sextant photo, blue-noise braille, palette pop-art emoji); named user
  presets in localStorage (namespaced key, JSON schema versioned); per-mode setting memory; session
  autosave of settings only (never image data). Gallery thumbnails render live from the current source
  at low columns.
- **Share link** (`src/lib/url-codec.ts`): settings encoded compactly (short keys, base64url JSON) into
  `location.hash`; decoded and validated on load with out-of-range clamping. Copy-link button. No
  image data ever in the URL.
- **Keyboard shortcuts**: 1-8 mode select, mod+Z/mod+shift+Z history, space play/pause when animation,
  arrow keys scrub when timeline focused. Documented in the about panel.

### 3.6 Exports
- ANSI profile select: truecolor (existing), 256, 16, mono; quantization via color.ts.
- HTML export: single self-contained file, run-length merged spans, inline CSS, correct escaping.
- Rich clipboard: ClipboardItem with text/html plus text/plain fallback.
- PNG: scale 1x/2x/4x select; transparent background toggle (background = null path in raster).
- Markdown copy: fenced code block variant for Discord/Reddit/GitHub.
- All animation exports live behind the transport bar (WebM, GIF); frame-count and size shown honestly.

### 3.7 Product feel
- About/privacy panel (dialog): what runs where, the no-upload guarantee, shortcut list, honest
  limitations (Messages forecast, GIF palette, Safari animation fallback).
- Empty states for: no camera permission, unsupported decoder, zero-frame video.
- No emojis in UI copy. No decorative animation. Existing visual language (near-black, zinc, amber-400
  accent, square corners, IBM Plex Mono data / Manrope UI) is preserved and refined, not replaced.

## 4. Architecture

### 4.1 Engine layout after refactor
```
src/lib/engine/types.ts        RenderSettings (final shape), GlyphMode, DitherMode, ColorMode,
                               GlyphCell, GlyphArtwork, defaults
src/lib/engine/color.ts        hexToRgb, cssRgb, mix, luminance, OKLab, palettes, nearest-color
src/lib/engine/sampling.ts     createSamples, adjustSamples (incl. autoLevels), sobel helpers,
                               makeArtwork, graphemes
src/lib/engine/dither.ts       ordered + error-diffusion kernel table
src/lib/engine/renderers/      density.ts (ascii/blocks/custom/illusion), braille.ts, emoji.ts,
                               contour.ts, subcell.ts, halftone.ts, structural.ts, index.ts (registry)
src/lib/engine/index.ts        renderGlyphs facade (dispatch: mode -> renderer; blocks+subcell ->
                               subcell; mapping=structure -> structural), re-exports
src/lib/glyph-engine.ts        thin re-export shim so existing imports keep working
```
RenderSettings final shape adds: `mapping: 'density' | 'structure'`, `subcell: '1x1' | '2x2' | '2x3'`,
`autoLevels: boolean`, `palette: string` (palette id for colorMode 'palette'), extended DitherMode union.
The refactor lands ALL new settings fields (with defaults and no behavior change) so downstream agents
never touch the same type file concurrently; new GlyphMode/DitherMode union values are added only by
the renderer/dither owner.

### 4.2 App layout after refactor
```
src/App.tsx                 shell + layout only
src/state/store.tsx         useReducer store: settings, history integration, source slot,
                            animation slot, playback state, status; typed actions
src/components/             SourcePanel, ModePicker, PreviewStage (static grid + canvas live path),
                            TransportBar, TreatmentPanel, ExportPanel, StyleGallery, FidelityMeter,
                            AboutPanel, StatusBar, RangeControl (moved)
```
Static preview keeps the selectable per-span DOM grid. Live/animation preview uses the shared canvas
rasterizer (DOM grids cannot repaint at 30fps).

### 4.3 File ownership for parallel build (no two agents share a file)
- Stage R (sequential): architecture refactor as above, zero behavior change, tests stay green, commit.
- Stage E (parallel):
  - E1 renderers/dither/color: contour.ts, subcell.ts, halftone.ts, dither.ts, color.ts,
    renderers/index.ts wiring for its modes, types.ts union extensions, mode default updates.
  - E2 structural: renderers/structural.ts only (self-contained, injected-atlas tests); wired later by E4.
  - E3 motion: sources/*, animation.ts, raster.ts (new files only).
  - E5 studio libs: history.ts, presets.ts, fidelity.ts, url-codec.ts (new files only).
- Stage E4 (after E1+E2+E3): exporters extension (needs color + raster), gifenc install and
  verification, structural wiring into the registry dispatch, cross-module consistency check, full gates.
- Stage U (sequential): U1 full UI integration (store, components, every feature wired end to end);
  U2 design pass reading the three design skills (frontend-design, not-ai-ui, premium-ui-craft),
  polish only, no behavior change.
- Stage V: gates + Playwright E2E pressure (happy, adversarial, responsive), fix loop, review.

### 4.4 Testing strategy
- Engine/lib tests run in vitest node environment with duck-typed ImageData objects (existing pattern).
  Every pure module ships tests: contour orientation on synthetic gradients, subcell bit-pattern
  endpoints, halftone determinism, structural matching with injected atlases, each dither kernel's
  determinism and endpoints, OKLab known values, xterm 256 exact corners, fidelity endpoints, history
  coalescing, url-codec round-trip and hostile-input clamping, presets schema versioning, animation
  clock math.
- DOM-dependent paths (decoder, camera, banner raster, recorder, clipboard) are verified in the real
  browser via Playwright; camera via permission-denied path plus code review if fake-device flags are
  unavailable in the MCP browser.
- Playwright pressure pass includes: every mode x a demo source, animated GIF fixture ingest (fixture
  generated at verify time), banner flow, timeline scrub, every export button (download events or
  clipboard, console-error watch), URL share round-trip, preset save/load, undo/redo, 390x844 and
  1440x900 layouts, adversarial: rapid mode switching during playback, garbage file drop, huge column
  slider during live render, double-click exports, hash tampering.

## 5. Acceptance criteria (added to MVP's)
- All 8 modes plus quadrant/sextant detail and structure mapping produce distinct, recognizable output
  from the face fixture.
- A dropped animated GIF plays in the preview with working scrub, and exports a WebM and a GIF whose
  frame counts match the capped source.
- Camera flow works or degrades to a clear denied state; tracks released on stop (verified via
  navigator.mediaDevices state).
- Banner text renders through every mode.
- Share URL round-trips every setting; hostile hash input cannot crash the app.
- Undo/redo restores exact settings; presets persist across reload.
- Fidelity score: 100 on identity fixture, low on inverted fixture.
- ANSI 256/16 outputs use only legal indices; HTML export opens standalone with correct visuals.
- Lint, tests, tsc build, audit all green; no console errors during the full Playwright pass.

## 6. Cut from this release (deliberate)
PWA install, crop/zoom/pan, Web Worker pipeline (revisit if live camera measures over 16ms/frame at
cap), CRT theme, audio-reactive drive, onboarding tour, print stylesheet, SVG font embedding
(opentype.js), social card export, command palette, A/B compare view, Web Share API. Rationale: scope
protection for a one-night verified build; none are load-bearing for the product thesis.

## 7. Risks and mitigations
- ImageDecoder is Chromium/Firefox only: feature-detect, single-frame fallback with honest status.
- GIF encode jank on long clips: 240-frame cap, size readout, encode progress status.
- Structure atlas quality depends on font rasterization: cache per charset, test with injected
  atlases, visual verification in Playwright.
- Memory: frame caps (240), 1400px source cap retained, rendered-frame cache holds artworks not
  ImageData.
- gifenc API drift: read node_modules README before use; unit-test the encode path in node (gifenc is
  pure JS, works headless).
