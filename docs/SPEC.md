# GlyphLab product and technical specification

Status: implemented P0/P1 browser studio, July 15, 2026.

## 1. Product thesis

GlyphLab is one coherent image-to-glyph studio, not a collection of unrelated converters. A user imports an image once, tunes one shared visual pipeline, switches freely among text-art languages, and chooses between editable text and visually exact output.

The defining promise is: **private input, live transformation, honest output fidelity**.

## 2. Goals and non-goals

### Goals

- Turn an ordinary image into recognizable ASCII, Unicode shade, Braille, emoji, custom-character, or optical-dither artwork in under one interaction cycle.
- Keep pixel data local to the browser.
- Make all advertised modes algorithmically distinct.
- Share one source/tone state across modes.
- Export from the same canonical document shown in preview.
- Make Apple Messages output explicit about wrap risk and exact-image fallback.
- Work at phone, tablet, laptop, and wide desktop sizes with full keyboard access.

### Non-goals for this release

- Cloud storage, accounts, publishing, or server-side image processing.
- Remote URL ingestion, because it complicates privacy and canvas origin cleanliness.
- Animated image/video conversion.
- A promise that editable text has pixel-identical layout in third-party apps.
- Semantic Braille translation; Braille glyphs are used as an 8-dot graphics encoding.

## 3. Primary workflow

1. The app opens with a useful local demo so every control is immediately testable.
2. The user drops, chooses, or pastes an image.
3. The image is validated, decoded with EXIF orientation, and capped at 1,400 px on its longest side.
4. ASCII renders by default. The user can change render language without re-importing.
5. Shared controls update exposure, contrast, gamma, edge signal, resolution, dither, color, and inversion.
6. Mode-specific controls appear only where meaningful: Braille threshold, custom ramp, source-color saturation.
7. The user optionally chooses an iPhone Messages target. GlyphLab measures the widest glyph under an Apple-system-font approximation, applies a 10% reserve, lowers columns, and preflights the finished rows.
8. The user copies editable text or a pixel-exact PNG, or downloads TXT/PNG/SVG/ANSI.

## 4. Render languages

| Mode | Cell model | Mapping | Default |
| --- | --- | --- | --- |
| ASCII | one sample per cell | perceived luminance into ` .,:;irsXA253hMHGS#9B&@` | 72 columns, no dither |
| Blocks | one sample per cell | Unicode ` ░▒▓█` density ramp | 64 columns, Bayer 4×4 |
| Braille | eight samples per cell in a 2×4 grid | threshold bits packed into U+2800–U+28FF | 64 columns, Floyd–Steinberg |
| Emoji | one color sample per cell | nearest weighted RGB palette match | 28 columns, source color |
| Custom | one sample per cell | user-supplied grapheme ramp, dark to light | 64 columns |
| Illusion | one sample per cell plus edge blend | sparse shade ramp with forced ordered dither | 72 columns, high contrast |

## 5. Image pipeline

### Decode and memory

- Inputs: PNG, JPEG, WebP, and the first decodable frame of GIF through the native file decoder.
- Reject non-images and encoded files above 20 MB with an adjacent error.
- Decode with `createImageBitmap(file, { imageOrientation: "from-image" })`.
- Scale directly to at most 1,400 px on the long edge, avoiding a second full-resolution canvas.
- Close the `ImageBitmap` after drawing.
- Composite transparent pixels against the chosen output background during sampling.

### Sampling and tone

- Output rows are `round(sourceHeight / sourceWidth × columns × aspectCorrection)`.
- The aspect correction is 0.52 for monospaced text cells and 0.95 for near-square emoji.
- Each logical sample is an area mean of the corresponding source rectangle.
- sRGB channels are linearized at 0.04045, combined as `Y = 0.2126R + 0.7152G + 0.0722B`, then encoded back to a perceptual display value for ramp mapping.
- Contrast is centered around 0.5; exposure is additive; gamma is applied once; inversion happens after tone mapping.
- Edge signal is a Sobel magnitude blended with adjusted luminance.

### Dithering

- Bayer uses the standard 4×4 threshold order and offsets luminance relative to the number of available ramp levels.
- Floyd–Steinberg quantizes the current cell then distributes error right/down-left/down/down-right with weights 7/16, 3/16, 5/16, and 1/16.
- Bounds are clipped; scanning is deterministic, left-to-right and top-to-bottom.

### Braille packing

Within each 2×4 sample cell, set bit values:

```text
0x01  0x08
0x02  0x10
0x04  0x20
0x40  0x80
```

The output glyph is `String.fromCodePoint(0x2800 + bits)`.

## 6. Messages-safe behavior

Apple does not publish a stable web contract for Messages bubble width, whitespace normalization, destination font metrics, or emoji advance. Therefore GlyphLab exposes a forecast, not a guarantee.

- Profiles use conservative content widths of 220, 260, and 300 CSS px for compact, standard, and wide iPhones.
- Measurement uses `17px -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui` and keeps a 10% reserve.
- The resolution preset is computed from the widest glyph in the active mode rather than a universal character count.
- Finished rows are measured as full strings. If any exceeds the reserve, the UI shows the estimated excess and a corrective action.
- Text export removes trailing spaces and replaces layout spaces with U+2800 Braille blank (or a visible emoji placeholder for emoji mode) to reduce trimming/collapse risk.
- Exact PNG copy is presented next to text copy and is the fidelity-safe recommendation.
- Required release validation: paste draft, send, receive, and copy back on at least one compact and one wide iPhone, at default and enlarged Dynamic Type.

## 7. Canonical data and exports

`GlyphArtwork` contains rows of `{ char, color, luminance }`, source aspect, column count, and row count. This single object feeds:

- DOM preview with per-cell color;
- plain UTF-8 text and Messages-safe text;
- 24-bit ANSI with explicit per-line reset;
- SVG with escaped glyph text and explicit cell positions;
- deterministic 2× PNG canvas rendering;
- Async Clipboard text and PNG representations.

Object URLs are revoked after replacement/download. PNG export uses a documented fixed scale rather than device pixel ratio.

## 8. Responsive and accessible UI

- Wide desktop: source/modes, preview, and treatment/export form a three-column workbench.
- Tablet: source and modes stack above the preview and controls.
- Phone: two-column mode chooser, horizontally contained art surface, then full-width controls.
- All controls are native inputs/buttons/selects with visible focus; mode selection uses a native radio group.
- Icon-only interactive controls are not used.
- Errors render beside the failed source/export action.
- Status changes use one polite live region.
- The generated artwork exposes a dimensional accessible label; the source retains descriptive alt text.
- No forced animation, layout animation, gradients, glow affordances, or full-viewport fixed surfaces.

## 9. Acceptance criteria

- All six modes generate non-identical output from the built-in face fixture.
- Black/white fixtures map to the expected ramp endpoints.
- A full 2×4 white sample maps to U+28FF and a black sample to U+2800.
- Bayer and Floyd paths are deterministic.
- Custom ramps preserve Unicode grapheme clusters where `Intl.Segmenter` exists.
- Copy text and copy PNG succeed from a user gesture in a secure browser context.
- Downloaded TXT, SVG, ANSI, and PNG are non-empty and open in their target viewer.
- An iPhone target either passes the measured reserve or clearly warns.
- 390×844 and 1440×900 viewports expose all workflow stages without clipped horizontal application layout.
- TypeScript build, lint, unit tests, dependency audit, and real-browser smoke flow pass.

## 10. Future work

- Worker/OffscreenCanvas path once measured conversions exceed 50 ms on representative mobile devices.
- Atkinson dither, Unicode quadrant/subcell renderer, ANSI 16/256 profiles, HTML export, and SVG text-outline option.
- Crop/fit controls, undo/redo, destination character budgets, saved local presets, and offline PWA install.
- True emoji feature matching from a calibrated sprite atlas; current emoji uses a curated approximate RGB palette.
- Device-calibrated Messages profiles and a share-sheet path using `navigator.share({ files })`.
