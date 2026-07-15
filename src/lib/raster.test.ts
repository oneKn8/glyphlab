import { describe, expect, it } from 'vitest'
import { artworkMetrics } from './raster'
import type { GlyphArtwork } from './glyph-engine'

function artwork(columns: number, rowCount: number): GlyphArtwork {
  return { rows: [], text: '', columns, rowCount, sourceAspect: 1 }
}

describe('artworkMetrics', () => {
  it('matches the original exporter metrics at scale 2', () => {
    const metrics = artworkMetrics(artwork(72, 40), 2)
    expect(metrics.fontSize).toBe(28)
    expect(metrics.cellWidth).toBeCloseTo(28 * 0.62)
    expect(metrics.lineHeight).toBeCloseTo(28 * 1.12)
    expect(metrics.padding).toBe(28)
    expect(metrics.width).toBe(Math.ceil(72 * 28 * 0.62 + 28 * 2))
    expect(metrics.height).toBe(Math.ceil(40 * 28 * 1.12 + 28 * 2))
  })

  it('scales linearly with the scale factor', () => {
    const one = artworkMetrics(artwork(10, 10), 1)
    const four = artworkMetrics(artwork(10, 10), 4)
    expect(one.fontSize).toBe(14)
    expect(four.fontSize).toBe(56)
  })

  it('defaults to scale 2', () => {
    expect(artworkMetrics(artwork(10, 10)).fontSize).toBe(28)
  })
})
