import { describe, expect, it } from 'vitest'
import { artworkToAnsi, artworkToHtml, artworkToSvg, toMarkdownFence } from './exporters'
import { GLYPH_CELL_ASPECT, GLYPH_LINE_HEIGHT } from './raster'
import type { GlyphArtwork, GlyphCell } from './glyph-engine'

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
