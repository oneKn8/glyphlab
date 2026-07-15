# GlyphLab

A private, browser-native studio for turning stills, animations, video, live camera, and typed banners into ASCII, contour, Unicode block, Braille, halftone, terminal-pixel, emoji, custom-glyph, optical-illusion, and buildable craft-pattern art (LEGO, Perler, cross-stitch, knitting, Minecraft). Every pixel is decoded and analyzed on the device. No upload, account, or server is involved.

## What works

- Sources: drop, choose, or paste PNG/JPEG/WebP stills; ingest animated GIF, WebP, and APNG or a video file as a frame timeline; sample a live camera; rasterize typed banner text into the same pipeline.
- Fourteen renderers in three families. Text signal: ASCII density, direction-mapped Contour, 2x4 Braille, custom grapheme ramps, forced-dither Illusion. Block signal: Unicode Blocks with optional 2x2 quadrant and 2x3 sextant subcell detail, clustered-dot Halftone, terminal Pixels half-block, OKLab-matched Emoji. Craft patterns: LEGO plate mosaic, Perler beads, DMC cross-stitch, knitting chart, Minecraft blocks. ASCII and Custom add a Structure mapping that chooses glyphs by shape, not tone alone.
- Terminal pixels use the U+2580 half-block technique with an independent foreground and background color per cell, doubling vertical resolution for true full-color terminal images; every color export now carries per-cell background.
- Craft patterns turn the artwork into a buildable object: each of the five crafts ships a verified physical palette keyed by its real ordering code (BrickLink color id, Perler product code, DMC floss code, yarn shade, Minecraft block id), a bill of materials, a printable pattern chart with symbols and 10-cell rulers, and true physical dimensions. Downloads include HTML/SVG charts, a BrickLink wanted-list XML for LEGO, and an .mcfunction wall for Minecraft.
- Nine dithers: none, Bayer, Floyd-Steinberg, Atkinson, Jarvis, Stucki, Sierra, Burkes, and a void-and-cluster blue-noise screen. Shared exposure, contrast, gamma, edge, threshold, saturation, inversion, auto-levels, and resolution controls apply to every frame.
- Color: mono, source, duotone, and palette quantization (terminal 16, xterm 256, Game Boy, CGA, pop-art) using OKLab nearest-color matching.
- Motion: a timeline transport (play, pause, loop, scrub, step, fps readout) drives the whole pipeline per frame; export animations to WebM or animated GIF, or to a glyph movie: a self-playing terminal script, an asciinema .cast recording, or a single-file HTML player.
- Studio: undo/redo history, a curated style gallery with live thumbnails, named local presets, per-mode setting memory, session autosave, and shareable settings permalinks that carry settings only, never pixels.
- Instrument: a fidelity meter reporting how faithfully the rendered luminance tracks the source, honest about inversion, flat inputs, and the quantization loss craft palettes introduce.
- Apple Messages targets with mode-specific measured safe widths, a 10% wrapping reserve, Braille-blank spacing, and an exact-image fallback.
- Exports: copy text, rich HTML, or PNG; download TXT, PNG (1x/2x/4x, optional transparent), SVG, ANSI (truecolor/256/16/mono), a standalone HTML file, and a Markdown fence.
- Responsive, keyboard-accessible UI with 1-9 mode shortcuts, undo/redo and playback keys, an about/privacy panel, refined empty states, and built-in demo images.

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

The app uses React, TypeScript, Vite, and Tailwind CSS over a pure conversion engine under `src/lib/engine`. A canonical `GlyphArtwork` feeds the selectable DOM preview, a shared canvas rasterizer used for live and animated playback, and every exporter. Sources, the motion clock, undo/redo history, presets, the share codec, and the fidelity instrument are separate pure modules with their own tests. Settings arriving from a preset, the autosaved session, or a share link are sanitized to a complete, valid `RenderSettings` before they can reach a renderer, so an unknown mode or an out-of-range column count can never crash the app. Craft renderers quantize each cell to a verified physical palette (`src/lib/engine/craft-palettes.ts`) and draw their pieces through a canvas cell painter, while the craft pattern-chart, bill-of-materials, and glyph-movie builders (`src/lib/exporters-craft.ts`, `src/lib/exporters-movie.ts`) are pure string modules with their own tests. No server, account, analytics, or upload API is involved. The only runtime dependency beyond React is `gifenc` for GIF encoding.

See [docs/SPEC.md](docs/SPEC.md) for the product and technical specification.
</content>
</invoke>
