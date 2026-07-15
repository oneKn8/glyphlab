import { describe, expect, it } from 'vitest'
import { artworkToAnsi, artworkToHtml, artworkToSvg, toMarkdownFence } from './exporters'
import { GLYPH_CELL_ASPECT, GLYPH_LINE_HEIGHT } from './raster'
import { DEFAULT_SETTINGS, renderGlyphs } from './glyph-engine'
import type { GlyphArtwork, GlyphCell } from './glyph-engine'

// A cell carrying an explicit two-color background.
function bgCell(char: string, color: string, background: string): GlyphCell {
  return { char, color, luminance: 0.5, background }
}

// Solid gray image for exercising the real renderers (no background is ever set).
function solidImage(width: number, height: number, value: number): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < data.length; index += 4) {
    data[index] = value
    data[index + 1] = value
    data[index + 2] = value
    data[index + 3] = 255
  }
  return { width, height, data } as ImageData
}

const artwork: GlyphArtwork = {
  rows: [[{ char: '<', color: 'rgb(255 128 0)', luminance: 0.5 }]],
  text: '<',
  columns: 1,
  rowCount: 1,
  sourceAspect: 1,
}

function cell(char: string, color: string): GlyphCell {
  return { char, color, luminance: 0.5 }
}

function makeArtwork(rows: GlyphCell[][]): GlyphArtwork {
  return {
    rows,
    text: rows.map((row) => row.map((c) => c.char).join('')).join('\n'),
    columns: rows[0]?.length ?? 0,
    rowCount: rows.length,
    sourceAspect: 1,
  }
}

const ESC = '\u001b'

describe('exporters', () => {
  it('writes true-color ANSI escape sequences', () => {
    expect(artworkToAnsi(artwork)).toContain(`${ESC}[38;2;255;128;0m<`)
  })

  it('escapes glyphs in SVG output', () => {
    const svg = artworkToSvg(artwork, '#000000')
    expect(svg).toContain('&lt;')
    expect(svg).toContain('<svg')
  })

  it('sizes SVG cells from the shared glyph metrics', () => {
    const art = makeArtwork([[cell('a', 'rgb(0 0 0)'), cell('b', 'rgb(0 0 0)')]])
    const fontSize = 14
    const cellWidth = fontSize * GLYPH_CELL_ASPECT
    const lineHeight = fontSize * GLYPH_LINE_HEIGHT
    const width = Math.ceil(2 * cellWidth + fontSize * 2)
    const height = Math.ceil(1 * lineHeight + fontSize * 2)
    const svg = artworkToSvg(art, '#000000', fontSize)
    expect(svg).toContain(`width="${width}"`)
    expect(svg).toContain(`height="${height}"`)
  })

  it('derives the HTML export line-height from the shared metric', () => {
    const html = artworkToHtml(makeArtwork([[cell('a', 'rgb(0 0 0)')]]), '#000000')
    expect(html).toContain(`14px/${GLYPH_LINE_HEIGHT} "IBM Plex Mono"`)
  })
})

describe('ANSI color profiles', () => {
  const swatches = makeArtwork([[
    cell('K', 'rgb(0 0 0)'),
    cell('W', 'rgb(255 255 255)'),
    cell('R', 'rgb(255 0 0)'),
    cell('G', 'rgb(128 128 128)'),
  ]])

  it('maps exact colors to their xterm 256 indices', () => {
    const out = artworkToAnsi(swatches, '256')
    expect(out).toContain(`${ESC}[38;5;16mK`) // cube black
    expect(out).toContain(`${ESC}[38;5;231mW`) // cube white
    expect(out).toContain(`${ESC}[38;5;196mR`) // cube pure red
    expect(out).toContain(`${ESC}[38;5;244mG`) // gray ramp mid
  })

  it('maps exact colors to their ANSI 16 indices', () => {
    const out = artworkToAnsi(swatches, '16')
    expect(out).toContain(`${ESC}[38;5;0mK`) // black
    expect(out).toContain(`${ESC}[38;5;15mW`) // white
    expect(out).toContain(`${ESC}[38;5;9mR`) // bright red
    expect(out).toContain(`${ESC}[38;5;8mG`) // gray
  })

  it('only emits legal 256-palette indices (0-255)', () => {
    const out = artworkToAnsi(swatches, '256')
    for (const match of out.matchAll(/\[38;5;(\d+)m/g)) {
      const index = Number(match[1])
      expect(index).toBeGreaterThanOrEqual(0)
      expect(index).toBeLessThanOrEqual(255)
    }
  })

  it('only emits legal 16-palette indices (0-15)', () => {
    const out = artworkToAnsi(swatches, '16')
    const indices = [...out.matchAll(/\[38;5;(\d+)m/g)].map((m) => Number(m[1]))
    expect(indices.length).toBeGreaterThan(0)
    for (const index of indices) {
      expect(index).toBeGreaterThanOrEqual(0)
      expect(index).toBeLessThanOrEqual(15)
    }
  })

  it('emits no color sequences in the mono profile', () => {
    const out = artworkToAnsi(swatches, 'mono')
    expect(out).not.toContain(ESC)
    expect(out).toBe('KWRG')
  })

  it('parses hex cell colors as well as rgb() colors', () => {
    const hexArt = makeArtwork([[cell('X', '#ff8000')]])
    expect(artworkToAnsi(hexArt, 'truecolor')).toContain(`${ESC}[38;2;255;128;0mX`)
  })
})

describe('HTML export', () => {
  it('escapes the five markup-significant characters in glyphs', () => {
    const art = makeArtwork([[
      cell('<', 'rgb(0 0 0)'),
      cell('>', 'rgb(0 0 0)'),
      cell('&', 'rgb(0 0 0)'),
      cell('"', 'rgb(0 0 0)'),
    ]])
    const html = artworkToHtml(art, '#0c0d0d')
    expect(html).toContain('&lt;')
    expect(html).toContain('&gt;')
    expect(html).toContain('&amp;')
    expect(html).toContain('&quot;')
    // The raw dangerous sequence must never appear in the body span.
    expect(html).not.toContain('<span style="color:rgb(0 0 0)"><')
  })

  it('is a self-contained document with the glyphs preserved', () => {
    const art = makeArtwork([[cell('@', 'rgb(255 255 255)'), cell('#', 'rgb(255 255 255)')]])
    const html = artworkToHtml(art, '#0c0d0d')
    expect(html.startsWith('<!doctype html>')).toBe(true)
    expect(html).toContain('<pre class="glyphlab">')
    expect(html).toContain('@#')
    expect(html).toContain('background: #0c0d0d')
  })

  it('run-length merges consecutive cells that share a color', () => {
    const art = makeArtwork([[
      cell('a', 'rgb(0 0 0)'),
      cell('b', 'rgb(0 0 0)'),
      cell('c', 'rgb(1 1 1)'),
    ]])
    const html = artworkToHtml(art, '#000000')
    const spans = html.match(/<span /g) ?? []
    expect(spans.length).toBe(2)
    expect(html).toContain('>ab</span>')
    expect(html).toContain('>c</span>')
  })

  it('neutralizes a hostile color value instead of trusting it', () => {
    const art = makeArtwork([[cell('x', 'rgb(0 0 0)"></span><script>alert(1)</script>')]])
    const html = artworkToHtml(art, '#000000')
    expect(html).not.toContain('<script>')
    expect(html).toContain('color:#000000')
  })
})

describe('markdown fence', () => {
  it('wraps plain art in a triple-backtick fence', () => {
    const art = makeArtwork([[cell('.', 'rgb(0 0 0)')]])
    expect(toMarkdownFence(art)).toBe('```\n.\n```')
  })

  it('accepts an optional language tag', () => {
    const art = makeArtwork([[cell('.', 'rgb(0 0 0)')]])
    expect(toMarkdownFence(art, 'text')).toBe('```text\n.\n```')
  })

  it('grows the fence so embedded backticks cannot break out', () => {
    const art: GlyphArtwork = {
      rows: [[cell('`', 'rgb(0 0 0)')]],
      text: 'a ``` b',
      columns: 1,
      rowCount: 1,
      sourceAspect: 1,
    }
    const fenced = toMarkdownFence(art)
    expect(fenced.startsWith('````')).toBe(true)
    expect(fenced.endsWith('````')).toBe(true)
  })
})

describe('two-color cell backgrounds', () => {
  it('emits truecolor background runs and a single reset when the run ends', () => {
    const art = makeArtwork([[
      bgCell('A', 'rgb(255 0 0)', 'rgb(0 0 255)'),
      bgCell('B', 'rgb(255 0 0)', 'rgb(0 0 255)'),
      cell('C', 'rgb(255 0 0)'),
    ]])
    const out = artworkToAnsi(art, 'truecolor')
    // The shared background emits exactly once for the A/B run.
    expect(out).toContain(`${ESC}[48;2;0;0;255m`)
    expect((out.match(/\[48;2;0;0;255m/g) ?? []).length).toBe(1)
    // Ending the run restores the default background before the bare cell.
    expect(out).toContain(`${ESC}[49mC`)
    expect(out.endsWith(`${ESC}[0m`)).toBe(true)
  })

  it('quantizes backgrounds to xterm 256 indices', () => {
    const art = makeArtwork([[
      bgCell('K', 'rgb(255 255 255)', 'rgb(0 0 0)'),
      bgCell('R', 'rgb(255 255 255)', 'rgb(255 0 0)'),
    ]])
    const out = artworkToAnsi(art, '256')
    expect(out).toContain(`${ESC}[48;5;16m`) // black cube
    expect(out).toContain(`${ESC}[48;5;196m`) // pure red cube
  })

  it('maps backgrounds to the 40-47/100-107 SGR family in the 16 profile', () => {
    const art = makeArtwork([[
      bgCell('K', 'rgb(255 255 255)', 'rgb(0 0 0)'), // index 0 -> 40
      bgCell('W', 'rgb(0 0 0)', 'rgb(255 255 255)'), // index 15 -> 107
      bgCell('R', 'rgb(0 0 0)', 'rgb(255 0 0)'), // index 9 -> 101
      bgCell('G', 'rgb(0 0 0)', 'rgb(128 128 128)'), // index 8 -> 100
    ]])
    const out = artworkToAnsi(art, '16')
    expect(out).toContain(`${ESC}[40m`)
    expect(out).toContain(`${ESC}[107m`)
    expect(out).toContain(`${ESC}[101m`)
    expect(out).toContain(`${ESC}[100m`)
  })

  it('ignores background entirely in the mono profile', () => {
    const art = makeArtwork([[bgCell('A', 'rgb(255 0 0)', 'rgb(0 0 255)')]])
    const out = artworkToAnsi(art, 'mono')
    expect(out).not.toContain(ESC)
    expect(out).toBe('A')
  })

  it('adds a span background-color and breaks the run when the background changes', () => {
    const art = makeArtwork([[
      bgCell('a', 'rgb(0 0 0)', 'rgb(255 0 0)'),
      bgCell('b', 'rgb(0 0 0)', 'rgb(255 0 0)'),
      bgCell('c', 'rgb(0 0 0)', 'rgb(0 255 0)'),
    ]])
    const html = artworkToHtml(art, '#000000')
    expect((html.match(/<span /g) ?? []).length).toBe(2)
    expect(html).toContain('>ab</span>')
    expect(html).toContain('background-color:rgb(255 0 0)')
    expect(html).toContain('background-color:rgb(0 255 0)')
  })

  it('breaks an HTML run when only the background differs though the color matches', () => {
    const art = makeArtwork([[
      bgCell('a', 'rgb(0 0 0)', 'rgb(1 1 1)'),
      bgCell('b', 'rgb(0 0 0)', 'rgb(2 2 2)'),
    ]])
    expect((artworkToHtml(art, '#000000').match(/<span /g) ?? []).length).toBe(2)
  })

  it('sanitizes a hostile background value in HTML', () => {
    const art = makeArtwork([[bgCell('x', 'rgb(0 0 0)', 'rgb(0 0 0)"></span><script>alert(1)</script>')]])
    const html = artworkToHtml(art, '#000000')
    expect(html).not.toContain('<script>')
    expect(html).toContain('background-color:#000000')
  })

  it('adds an SVG background rect layer only when a cell carries a background', () => {
    const withBg = makeArtwork([[bgCell('a', 'rgb(0 0 0)', 'rgb(10 20 30)')]])
    const svg = artworkToSvg(withBg, '#000000')
    // One full-canvas rect plus one cell rect.
    expect((svg.match(/<rect/g) ?? []).length).toBe(2)
    expect(svg).toContain('fill="rgb(10 20 30)"')
    // The background group is emitted before the text group.
    expect(svg.indexOf('<g>')).toBeGreaterThan(-1)
    expect(svg.indexOf('<g>')).toBeLessThan(svg.indexOf('<g font-family'))
  })
})

describe('background-free regression guard', () => {
  // Hand-written expected strings encode the pre-change export format exactly, so
  // any drift on the background-free path (extra codes, reordering, changed runs)
  // fails here.
  const art = makeArtwork([[
    cell('#', 'rgb(255 0 0)'),
    cell('#', 'rgb(255 0 0)'),
    cell('.', 'rgb(0 255 0)'),
  ]])

  it('produces the exact pre-change truecolor ANSI', () => {
    const expected = `${ESC}[38;2;255;0;0m##${ESC}[38;2;0;255;0m.${ESC}[0m`
    expect(artworkToAnsi(art, 'truecolor')).toBe(expected)
    expect(artworkToAnsi(art, 'truecolor')).not.toContain('[48;')
    expect(artworkToAnsi(art, 'truecolor')).not.toContain('[49m')
  })

  it('produces color-only HTML spans with no background-color', () => {
    const html = artworkToHtml(art, '#0c0d0d')
    expect(html).toContain('<span style="color:rgb(255 0 0)">##</span>')
    expect(html).toContain('<span style="color:rgb(0 255 0)">.</span>')
    expect(html).not.toContain('background-color')
  })

  it('produces SVG with a single canvas rect and no background layer', () => {
    const svg = artworkToSvg(art, '#0c0d0d')
    expect((svg.match(/<rect/g) ?? []).length).toBe(1)
    expect(svg).not.toContain('<g>')
  })

  it('leaves artwork from the real renderers free of background artifacts', () => {
    const artwork = renderGlyphs(solidImage(16, 4, 200), { ...DEFAULT_SETTINGS, mode: 'ascii', columns: 8, colorMode: 'source' })
    expect(artwork.rows.every((row) => row.every((c) => c.background === undefined))).toBe(true)
    const ansi = artworkToAnsi(artwork, 'truecolor')
    expect(ansi).not.toContain('[48;')
    expect(ansi).not.toContain('[49m')
    expect(artworkToHtml(artwork, '#0c0d0d')).not.toContain('background-color')
    expect((artworkToSvg(artwork, '#0c0d0d').match(/<rect/g) ?? []).length).toBe(1)
  })
})
