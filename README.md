# GlyphLab

A private, browser-native studio for turning images into ASCII, Unicode block, Braille, emoji, custom-glyph, and optical-illusion art.

## What works

- Drop, choose, or paste PNG/JPEG/WebP images; decoding and pixel analysis stay on the device.
- Six real renderers: ASCII density, Unicode shades, 2×4 Unicode Braille, color-matched emoji, custom grapheme ramps, and ordered-dither illusion.
- Live resolution, exposure, contrast, gamma, edge, threshold, saturation, inversion, Bayer, and Floyd–Steinberg controls.
- Source color, mono, and duotone preview.
- Apple Messages targets with mode-specific measured safe widths, a 10% wrapping reserve, Braille-blank spacing, and exact-image fallback.
- Copy text or PNG; download TXT, PNG, SVG, and 24-bit ANSI.
- Responsive keyboard-accessible UI with built-in demo images.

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

The app uses React, TypeScript, Vite, Tailwind CSS, and a pure conversion engine under `src/lib/glyph-engine.ts`. A canonical `GlyphArtwork` feeds the DOM preview and every exporter. No server, account, analytics, or upload API is required.

See [docs/SPEC.md](docs/SPEC.md) for the product and technical specification.
