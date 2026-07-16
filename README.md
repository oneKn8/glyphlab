# GlyphLab

Turn any image into text art, terminal movies, or a buildable physical pattern. Entirely in your browser, entirely on your device.

**Live studio: [glyphlab-rose.vercel.app](https://glyphlab-rose.vercel.app)**

![A very unimpressed Pallas's cat cycling through ten render modes](docs/media/modes.gif)

The same deeply unimpressed Pallas's cat, ten ways.

One image goes in. One shared tone pipeline (exposure, contrast, gamma, edge signal, nine dithers, four color models) feeds fourteen render languages. What comes out is real: selectable text you can paste anywhere, ANSI that plays in a terminal, or a pattern chart with a bill of materials you can actually order parts for.

```text
⠸⠐⠀⠀⠄⠠⠀⠀⠀⠄⡠⡀⡄⣄⢢⢊⢐⢡⢑⡃⣃⠪⡺⡜⢔⢑⢸⢸⢱⢹⢸⡪⡮⡢⠑⠔⠀⠀⠐⠐⠁⠂⠀⠀⠀⠀⠀⠀⠀⠀⡀⢂⢐⢐⢐⠔
⢨⠀⢀⢢⢰⢰⡰⡱⡕⡇⡇⡗⣽⡪⣳⢵⢱⢱⢑⢌⢆⢇⠂⠨⠀⠂⠱⣑⠕⡧⣳⠹⡑⠁⠌⠨⢂⠀⠄⠀⠀⠀⠀⠀⠀⢀⢀⢄⢄⢅⢰⢐⠔⡠⢑⢌
⢑⢁⢢⢗⢝⣕⢵⠱⡕⢇⢹⢸⣘⡪⡓⡳⠱⣃⠣⡑⡢⡁⠌⠀⢀⠁⠄⠑⢧⡙⢜⢕⢄⢅⢡⣁⠢⡂⡔⡨⡰⡂⠢⡐⠨⢊⢎⡪⡊⢎⢌⠆⢕⠰⢐⢀
⠀⠔⡝⠕⢝⢠⠱⡰⡪⡪⣺⢱⢱⢹⠸⡜⣄⢌⡪⣐⢔⡰⡰⡨⡄⣆⢢⢡⢢⢹⢐⢑⠌⡂⡣⠪⡨⡪⡸⡨⡢⡪⢪⢠⢅⢄⠡⢑⠘⠌⡔⡡⢡⢑⠅⡐
⠀⠀⠌⡮⡪⠦⣅⠇⡎⡜⡜⡎⡧⡃⡣⡹⡸⣌⢎⢆⢕⢜⢼⢸⢸⠰⡱⡱⣘⢜⢌⡪⡪⡳⡸⡘⡌⡆⡕⢌⢆⢪⢢⠣⡱⡱⡌⡔⡜⡜⢔⠨⡂⠕⢐⠈
⢠⢠⢣⢣⢮⢱⢱⢍⢎⢎⡪⡪⡢⡱⢌⠮⡪⡲⣓⢵⡱⣣⢊⢮⢢⢣⢣⢪⢪⢪⢕⢅⢇⢕⢱⢱⢑⢕⢘⢌⢎⡪⣲⢱⢕⣪⠸⡨⡪⡪⡱⡱⠨⠨⠠⢈
⡕⡕⡕⢝⡪⢇⢇⢇⢇⢇⠇⡕⣕⢕⢵⡹⡩⢧⡣⡣⡫⡌⡬⡪⡪⡸⡜⡜⡜⡸⡨⢪⢢⢣⢱⠸⡨⡢⡣⡱⡱⡱⣕⢵⡱⡣⡫⢌⢆⢇⢕⠸⢘⠨⠐⠠
⢱⢱⢱⢱⢪⢗⡕⣕⢎⢆⢕⢜⡬⢮⡘⣞⢜⢵⠣⡝⣜⢜⢌⢇⠧⣓⢕⡕⣕⢕⣃⢇⡭⡣⡣⡃⡇⡕⡜⡜⡪⡲⣲⢅⢇⢣⢣⢣⠣⡳⢐⠡⡑⢌⠌⠠
⢨⢎⢜⢜⠜⢔⠜⣜⢬⠢⡃⡇⡏⡃⡕⢘⠭⡃⢏⢎⢎⠄⡇⡪⢪⠪⣃⢣⠣⡒⠎⢧⢣⣓⠬⡪⢢⠱⡡⡣⢭⢹⢸⢱⢹⢸⡐⡅⡇⡇⢅⢕⠸⡐⠄⠂
⢸⢘⢔⢕⢵⢱⢩⠲⡘⡔⠡⡊⡔⡜⡌⡄⡮⡘⣕⠬⡘⢄⢅⠅⡕⣜⢔⢱⢨⢠⢱⠱⡌⡢⡃⡪⡊⢎⢪⢪⢪⢢⢣⢊⢎⠪⡐⢕⢕⢕⡑⢌⠊⠄⠂⠀
⢢⢡⢣⢣⡣⣣⢳⠣⡓⢜⢨⠪⢖⡥⣓⡹⣘⡔⡜⡝⡸⣰⢱⠱⡩⣎⢢⡨⡪⡪⠪⡪⣲⢱⢐⠔⢜⠬⡸⡸⡸⡰⡱⡑⡕⡍⠜⡜⡸⡨⡪⡢⡑⡅⠅⠀
⡜⡜⡜⡔⡕⡪⡪⡱⡝⣝⢭⢝⡕⡎⢔⢩⢓⢇⢇⢕⣕⢕⢕⢵⢱⢐⢗⢝⢝⢘⢥⡓⣜⢲⡑⢧⢣⢑⢌⢆⢇⢇⢇⢳⢘⢜⢜⠰⡑⡕⡕⣕⠎⠔⠀⠄
⢕⠅⡇⡇⡗⢝⢌⢎⢎⢎⢕⡲⡰⡸⡸⡑⡵⣱⢱⢣⢡⢍⡑⢕⢒⢆⢇⢎⢳⢱⢡⢕⢆⠇⢞⢜⢜⢆⢕⢰⢱⢑⢕⢕⢕⠕⡅⡣⡱⡡⡣⡣⡇⢇⠃⠅
⢅⢇⢕⢕⢭⢣⢏⡮⡣⢊⢜⢜⠼⡼⡼⡼⡼⡜⡦⣣⠡⡃⣌⢮⢪⣪⡪⡼⡔⣕⢕⢖⢦⢹⢨⢘⢜⢌⢖⠔⡡⠣⡃⡎⡔⡍⡊⢆⠕⡕⢜⢜⠜⡌⡪⡈
⢜⢎⠧⣫⢱⢽⢕⢏⢎⢮⠮⣳⢻⢜⢎⢕⡭⣪⢹⢱⢑⠕⡱⡩⡱⡑⡍⡎⢮⢪⢭⢇⡇⡇⡇⡇⢎⢮⢚⢎⢆⢣⠱⡨⡢⡱⢉⢢⠱⡱⡑⡕⡕⡡⡂⠆
⡸⡸⢉⢦⣳⢝⡭⡪⣓⢗⡯⡗⣏⢇⢇⢇⢕⠜⢜⡘⡤⢅⠣⠳⢌⢎⢜⢜⠜⡕⢵⡱⡕⣇⢧⡫⡒⡕⡕⡝⢮⡘⠜⡌⢆⠕⡅⡅⡣⡣⡣⡣⡣⣂⢊⠈
⡢⡣⢧⢻⡪⣏⢮⢪⢊⢇⠕⡜⡜⡜⡜⡔⢥⢝⡲⢕⢝⢜⢝⢜⢜⢔⡱⢨⢪⢪⢣⢣⢃⢇⠳⡱⡓⡜⣜⢬⢓⢮⡑⢌⠢⡱⢸⢨⠸⡸⡸⢪⢣⢣⠢⠡
⢍⠇⡯⣳⣹⢪⠪⡒⢕⢅⢇⢣⢊⢆⢕⢪⢪⢎⢎⢎⢎⢎⢎⢎⢎⢎⢆⠇⡎⢎⢆⢣⠱⡑⡅⢇⢣⢣⠝⣎⠮⣎⠢⢕⢌⠢⡡⡃⡇⡪⢢⢣⢳⡑⠅
⢪⢪⠪⡪⣊⠢⡱⡑⡕⡥⡣⡕⡕⡕⢜⢜⢜⢜⢜⢜⢜⢜⢔⠕⡅⡇⢇⢣⢃⢇⢇⢇⢇⢧⢱⠸⡨⡢⢪⢪⢲⢩⢪⠣⡣⡑⢕⠜⢔⠱⡘⡌⢎⢪⠪⡕
⢸⢢⢣⢊⢢⢑⠕⡜⡜⡜⡜⡜⡜⡜⢜⠜⡜⡜⡜⡜⢬⢢⢣⠣⡣⡪⡱⡡⡣⡪⡪⡪⡪⡪⡪⡣⢕⡱⡱⡱⡡⢣⠣⡑⡕⢝⡔⡍⡆⢇⢇⢣⢣⢣⢣⠱
⡐⢕⢜⢐⢅⠢⡣⢣⢫⢪⢪⢪⢪⢸⢰⢱⢑⢕⢱⠱⡱⢑⢅⠇⢕⢑⠕⡌⡪⡢⡣⡣⡣⡫⡪⡎⡎⢎⢎⡊⢎⢖⠍⢆⢇⠣⡳⡱⡑⡅⡇⡕⡕⡕⢕⢍
⡢⡱⡐⢕⢔⢑⠜⡜⡜⡜⡔⡕⡕⡕⡅⡇⡇⡇⡕⡅⢇⢕⠜⡜⡌⡆⡇⡕⡕⡅⡇⡎⡎⡎⡧⡹⡬⡣⡱⡘⢌⠢⢹⠰⡢⡑⡜⡜⡜⡜⡜⡌⡆⣇⢣⡱
⡪⠢⡊⢆⡣⡱⢸⢐⠕⡕⢅⢇⢣⢱⢱⢱⢱⢱⠱⡸⡘⡔⡕⡕⡕⡜⢌⢎⢎⢎⢪⠪⡚⡼⡜⢮⡪⡇⢇⢏⠢⠨⡐⢅⢕⠬⣊⠪⡣⡣⣣⢣⢣⢣⢣⢹
⢜⠨⠢⡱⡨⡊⢆⠕⡑⠜⢌⢢⢑⢕⢕⢅⢇⢇⢣⢱⢑⢜⢜⢜⢜⢜⢸⢸⢸⢨⢪⢪⢪⢪⢎⠦⡙⢜⢜⢈⢃⢅⢜⡜⡜⡜⡔⡕⡕⡕⡕⡅⡇⡇⡇⣗
⢌⠪⡑⡜⡔⢕⢅⠣⢊⠌⠌⡊⠔⡱⢱⢱⠸⡸⡨⡪⡸⡨⢪⢪⠣⢣⢣⠣⡳⡱⡱⡱⡸⡘⡜⢸⠨⡂⠄⡐⢕⠌⡓⢮⢪⢪⢪⢲⢱⢱⠱⡱⡕⡇⡇⡮
⠢⠡⡑⡜⡜⢜⢔⢑⠔⡁⠅⢜⢔⠨⡂⡅⡌⡘⠜⢜⢜⡐⡕⡢⡅⢕⢄⢑⠌⠌⢪⢘⠨⠂⢊⠨⢐⢄⠅⡢⠪⡘⢮⢣⠣⡣⡣⡣⡣⡃⡇⡇⡇⡇⡇⢧
⡑⠅⢕⢕⢕⢕⠕⡔⠅⡂⠡⢑⠰⢑⠑⢌⠢⡣⡱⡑⢔⠌⡊⡬⡪⡲⢁⠢⠊⠌⠠⠀⠄⡑⢄⠑⠅⠌⡂⠜⡜⡜⡸⡸⡜⡜⢜⠮⡪⣪⢪⢚⢜⢪⢺⢸
⢌⠪⡸⡸⡸⡑⢕⠌⡢⠨⠨⢐⢁⢂⠇⢕⢜⢪⠪⢂⠆⢬⠨⢊⠌⠊⠂⠨⠀⠌⠌⠜⠠⠨⠐⠨⠠⢑⡂⡇⡎⡜⣔⢕⢱⢱⢱⢱⢱⢸⣘⢕⢜⡌⣎⢪
```

That is a real Pallas's cat (the internet's permanently unimpressed wildcat) in Braille micro-pixels: every character carries a 2x4 dot grid, Floyd-Steinberg dithered. It is plain text. Select it, copy it, paste it into a chat.

## Fourteen render languages, three families

| Family | Modes | What makes them distinct |
| --- | --- | --- |
| Text signal | ASCII, Contour, Braille, Custom ramp, Illusion | Density ramps, edge-directed strokes, 2x4 Braille micro-pixels, your own glyphs, squint-to-reveal dither |
| Block signal | Blocks, Halftone, Terminal pixels, Emoji | Unicode shades with 2x2/2x3 subcell detail, print dot screens, half-block true-color pixels, OKLab-matched color tiles |
| Craft patterns | LEGO, Perler, Cross-stitch, Knit, Minecraft | Quantized to verified physical palettes, with a bill of materials and a printable chart |

ASCII and Custom also offer Structure mapping: every glyph in the ramp is rasterized into a coverage atlas and each image cell picks the glyph whose shape matches its local detail, not just its tone.

## Craft patterns you can actually build

![A quokka and her joey as a LEGO mosaic, with the bill of materials](docs/media/lego.png)

That is a quokka (the world's happiest animal) and her joey as 2,016 LEGO plates, with the exact parts list. Craft modes quantize the image to real, sourced color sets and treat the result as a build plan:

- **LEGO** matches against 45 solid plate colors keyed by BrickLink color ID, counts every 1x1 plate, computes baseplate size in centimeters, and exports a BrickLink wanted-list XML you can upload to order the parts.
- **Cross-stitch** uses 125 DMC floss codes, an aida-count select (11/14/16/18) that drives true finished-size math, and a printable chart with a distinct symbol per floss, rulers every ten stitches, and a legend.
- **Perler** covers 50 midi bead colors with 29x29 pegboard split lines in the chart.
- **Knit** charts at a real 20 stitches x 26 rows per 10 cm gauge, so the finished piece has the same proportions as the photo.
- **Minecraft** maps to 32 block colors (wool and terracotta; concrete shares wool's map colors byte-for-byte, so it is documented as a substitution instead) and exports a `.mcfunction` that builds your image as a wall in Java Edition 1.13+.

The palette hex values are on-screen approximations; the codes are the ordering truth, and the app says so. The bill of materials always sums exactly to the grid.

## Motion: glyph movies

![A cat losing its mind at a fish tank, rendered as terminal pixels and exported by GlyphLab itself](docs/media/glyph-movie.gif)

That is a cat reacting to a fish tank, rendered in terminal pixels, and the GIF itself was exported by GlyphLab. Drop an animated GIF or a video file, or point your camera at yourself, and the whole pipeline runs per frame with a transport bar (play, loop, scrub, step). Any animation exports as:

- **WebM** and **animated GIF** of the rendered glyph frames;
- a **self-playing terminal movie**: a plain `sh` script with the ANSI frames embedded, alt-screen handling, real per-frame timing, and hostile-content-safe quoting;
- an **asciinema `.cast`** (v2) for embedding terminal players;
- a **single-file HTML player** with scrub controls and its size shown before you download it.

Terminal pixels mode is the recommended movie profile: each character cell is a half-block carrying two true-color pixels, which doubles vertical resolution in any modern terminal.

```text
              ⢀⢀⣄⣠⣤⣢⣤⣔⣄⣠⣀⠀⡀
         ⣠⣰⡴⠟⠋⠋⠉⠂⢂⠀⠀⠐⠈⠊⠉⠛⡺⢶⣤⡠
       ⢠⢴⠟⠍⠂                ⠐⠙⠷⣥⡠
     ⢠⡾⠫⠁ ⢀⢠⡀                 ⠈⠝⣮⡄
    ⣼⠏⠌  ⣔⣶⢏                    ⢛⣧⢀
   ⡾⠑  ⢄⣿⣹⡎⠂                    ⠘⢷⡠
  ⡿⠁ ⠠⣸⢟⣜⡾⡀                      ⠑⣻⡠
  ⡇⠁ ⢢⣟⣜⢮⢳⡇                      ⢺⡇
  ⠈  ⠠⣽⡪⡮⡪⣏⡇⡀                    ⠐⣗⡁
  ⢀  ⠠⣟⡝⣞⢜⡖⡽⡆                    ⢈⣾
   ⢄ ⠐⢽⡺⣜⢵⡹⡪⡿⡔                  ⢀⡯⠂
   ⡇  ⠪⣯⡺⡜⣎⢯⢺⡻⣔                ⢀⢱⡇
   ⡠ ⠐⢹⡮⡳⡵⣹⡪⡮⣛⣧⣂              ⢄⡿
    ⡠  ⠻⣧⡫⡮⣚⢮⡺⣜⢽⢮⣆⡀⡀          ⡐⣼⠑
    ⢷⡄⡀ ⢊⢷⣝⢎⢧⢳⢕⢧⡳⡹⣝⢶⣥⣢⡠⣀⢀⢀⢀⢀⢀⢄⣄⣢⡵⠑ ⣐⡾⠑
     ⠻⣔⡀  ⠙⠯⣗⣝⢎⢧⣫⢺⡪⣇⢧⡳⣝⢽⡹⡝⣏⢯⡫⣯⢗⠫  ⠠⣸⢞⠈
      ⠨⢳⣥⢀ ⠈⠈⠝⡫⢧⣗⣵⢳⢕⢧⢳⢕⢧⣫⣺⢮⢗⠫⠑ ⠐⡐⣬⢞⠃⠁
        ⠘⠝⣮⣄⠄   ⠈⠈⠉⠋⠋⠫⠋⠍⠑⠁  ⡀⣄⡶⡛⠅⠁
           ⠊⠛⠷⢵⣔⣄⣄⢄⢀⢀⢀⢀⢀⢄⣠⣴⠼⠞⠫⠉
```

## A studio, not a converter

- **History**: undo/redo with coalescing, keyboard shortcuts (1-9 for modes, space for playback).
- **Style gallery**: eight curated looks with live thumbnails rendered from your own image.
- **Presets and memory**: named presets, per-mode setting memory, session autosave. Settings only; pixels are never persisted.
- **Share links**: the full recipe travels in the URL hash. No server ever sees your image.
- **Fidelity meter**: an honest instrument that scores how well the rendered tone tracks the source. It drops when you invert, and it tells you what it cannot measure (hue in emoji and craft tiles).
- **Exports**: copy as text or rich HTML, download TXT, PNG (1x/2x/4x, transparent optional), SVG, self-contained HTML, Markdown fence, and ANSI in truecolor, 256, 16, or mono.

## Private by design

Decoding, sampling, rendering, and every export happen in your browser. There is no server, no account, no analytics, no upload. The camera feed never leaves the device and stops the moment you switch away.

## Run it locally

```bash
git clone https://github.com/oneKn8/glyphlab
cd glyphlab
npm install
npm run dev     # http://localhost:5173
```

Verify the build the same way it was built:

```bash
npm run lint && npm test && npm run build
```

391 tests cover the engine, exporters, and studio state. Every physical palette value, dither kernel, color-space constant, and export format in the codebase was verified against its authoritative source, and the sources are cited in the code.

## Architecture in one breath

A pure TypeScript engine (`src/lib/engine`) renders a canonical artwork object from ImageData plus settings; a registry dispatches fourteen renderers over one shared sampling and tone pipeline; every exporter and both preview paths (DOM span grid for stills, canvas for motion and crafts) consume that same object; a single settings guard validates everything that enters from links or storage. React 19, Vite, Tailwind. One runtime dependency: `gifenc`.

See [docs/SPEC.md](docs/SPEC.md) for the full product and technical specification.

## Image credits

The demo subjects in this README are freely licensed and were rendered with GlyphLab itself:

- Pallas's cat by [Vauxford](https://commons.wikimedia.org/wiki/File:Pallas_Cat_(Otocolobus_manul)_(CWPG).jpg), CC BY-SA 4.0, cropped.
- Quokka with joey by [Looking glass](https://commons.wikimedia.org/wiki/File:Quokka_cropped.jpg), CC BY-SA 2.0.
- Cat reacting to a fish tank by [Danmation](https://commons.wikimedia.org/wiki/File:Cat_reacting_to_a_fish_tank.webm), CC BY 3.0, trimmed.
