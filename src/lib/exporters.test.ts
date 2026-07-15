import { describe, expect, it } from 'vitest'
import { artworkToAnsi, artworkToSvg } from './exporters'
import type { GlyphArtwork } from './glyph-engine'

const artwork: GlyphArtwork = {
  rows: [[{ char: '<', color: 'rgb(255 128 0)', luminance: 0.5 }]],
  text: '<',
  columns: 1,
  rowCount: 1,
  sourceAspect: 1,
}

describe('exporters', () => {
  it('writes true-color ANSI escape sequences', () => {
    expect(artworkToAnsi(artwork)).toContain('\u001b[38;2;255;128;0m<')
  })

  it('escapes glyphs in SVG output', () => {
    const svg = artworkToSvg(artwork, '#000000')
    expect(svg).toContain('&lt;')
    expect(svg).toContain('<svg')
  })
})
