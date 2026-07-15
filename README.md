# GlyphLab

A private, browser-native studio for turning stills, animations, video, live camera, and typed banners into ASCII, contour, Unicode block, Braille, halftone, emoji, custom-glyph, and optical-illusion art. Every pixel is decoded and analyzed on the device. No upload, account, or server is involved.

## What works

- Sources: drop, choose, or paste PNG/JPEG/WebP stills; ingest animated GIF, WebP, and APNG or a video file as a frame timeline; sample a live camera; rasterize typed banner text into the same pipeline.
- Eight renderers: ASCII density, direction-mapped Contour, Unicode Blocks with optional 2x2 quadrant and 2x3 sextant subcell detail, 2x4 Braille, clustered-dot Halftone, OKLab-matched Emoji, custom grapheme ramps, and forced-dither Illusion. ASCII and Custom add a Structure mapping that chooses glyphs by shape, not tone alone.
- Nine dithers: none, Bayer, Floyd-Steinberg, Atkinson, Jarvis, Stucki, Sierra, Burkes, and a void-and-cluster blue-noise screen. Shared exposure, contrast, gamma, edge, threshold, saturation, inversion, auto-levels, and resolution controls apply to every frame.
- Color: mono, source, duotone, and palette quantization (terminal 16, xterm 256, Game Boy, CGA, pop-art) using OKLab nearest-color matching.
- Motion: a timeline transport (play, pause, loop, scrub, step, fps readout) drives the whole pipeline per frame; export animations to WebM or animated GIF.
- Studio: undo/redo history, a curated style gallery with live thumbnails, named local presets, per-mode setting memory, session autosave, and shareable settings permalinks that carry settings only, never pixels.
- Instrument: a fidelity meter reporting how faithfully the rendered luminance tracks the source, honest about inversion and flat inputs.
- Apple Messages targets with mode-specific measured safe widths, a 10% wrapping reserve, Braille-blank spacing, and an exact-image fallback.
- Exports: copy text, rich HTML, or PNG; download TXT, PNG (1x/2x/4x, optional transparent), SVG, ANSI (truecolor/256/16/mono), a standalone HTML file, and a Markdown fence.
- Responsive, keyboard-accessible UI with 1-8 mode shortcuts, undo/redo and playback keys, an about/privacy panel, refined empty states, and built-in demo images.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Verify

```bash
npm run lint
npm test
npm run build
npm audit
```

## Architecture

The app uses React, TypeScript, Vite, and Tailwind CSS over a pure conversion engine under `src/lib/engine`. A canonical `GlyphArtwork` feeds the selectable DOM preview, a shared canvas rasterizer used for live and animated playback, and every exporter. Sources, the motion clock, undo/redo history, presets, the share codec, and the fidelity instrument are separate pure modules with their own tests. Settings arriving from a preset, the autosaved session, or a share link are sanitized to a complete, valid `RenderSettings` before they can reach a renderer, so an unknown mode or an out-of-range column count can never crash the app. No server, account, analytics, or upload API is involved. The only runtime dependency beyond React is `gifenc` for GIF encoding.

See [docs/SPEC.md](docs/SPEC.md) for the product and technical specification.
</content>
</invoke>
