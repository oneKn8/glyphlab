import { describe, expect, it } from 'vitest'
import { artworkMetrics, drawArtworkToCanvas, GLYPH_CELL_ASPECT, GLYPH_LINE_HEIGHT } from './raster'
import type { GlyphArtwork, GlyphCell } from './glyph-engine'

function artwork(columns: number, rowCount: number, cellAspect?: number): GlyphArtwork {
  return { rows: [], text: '', columns, rowCount, sourceAspect: 1, cellAspect }
}

function cellArtwork(rows: GlyphCell[][]): GlyphArtwork {
  return {
    rows,
    text: rows.map((row) => row.map((c) => c.char).join('')).join('\n'),
    columns: rows[0]?.length ?? 0,
    rowCount: rows.length,
    sourceAspect: 1,
  }
}

// Duck-typed 2D context capturing the draw calls drawArtworkToCanvas makes, so
// the painter/background wiring can be asserted without a real canvas.
function fakeCtx() {
  const calls = {
    fillRect: [] as Array<{ x: number; y: number; w: number; h: number; style: unknown }>,
    fillText: [] as Array<{ text: string; x: number; y: number; style: unknown }>,
  }
  const ctx = {
    canvas: { width: 0, height: 0 },
    fillStyle: '' as unknown,
    font: '',
    textBaseline: '',
    clearRect() {},
    fillRect(x: number, y: number, w: number, h: number) {
      calls.fillRect.push({ x, y, w, h, style: ctx.fillStyle })
    },
    fillText(text: string, x: number, y: number) {
      calls.fillText.push({ text, x, y, style: ctx.fillStyle })
    },
  }
  return { ctx, calls }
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

  it('is byte-identical when cellAspect is undefined (default monospace metrics)', () => {
    const withAspect = artworkMetrics(artwork(30, 30, undefined), 2)
    expect(withAspect.cellWidth).toBeCloseTo(28 * GLYPH_CELL_ASPECT)
    expect(withAspect.lineHeight).toBeCloseTo(28 * GLYPH_LINE_HEIGHT)
  })

  it('honors cellAspect 1.0: square cells, and a square grid rasters square', () => {
    const metrics = artworkMetrics(artwork(48, 48, 1.0), 2)
    // A square cell aspect draws cellWidth == lineHeight...
    expect(metrics.cellWidth).toBeCloseTo(metrics.lineHeight)
    // ...so an equal grid (columns == rows) yields ratio columns/rows == 1 and a
    // square canvas including the equal padding on both axes.
    expect(metrics.width).toBe(metrics.height)
    const cellRatio = (metrics.width - metrics.padding * 2) / (metrics.height - metrics.padding * 2)
    expect(cellRatio).toBeCloseTo(48 / 48)
  })

  it('honors a wide cellAspect (knit gauge) by widening the cell, not the line', () => {
    const aspect = 26 / 20
    const metrics = artworkMetrics(artwork(20, 20, aspect), 2)
    expect(metrics.lineHeight).toBeCloseTo(28 * GLYPH_LINE_HEIGHT)
    expect(metrics.cellWidth).toBeCloseTo(metrics.lineHeight * aspect)
    expect(metrics.cellWidth).toBeGreaterThan(metrics.lineHeight)
  })
})

describe('drawArtworkToCanvas two-color and painter wiring', () => {
  const art = cellArtwork([[
    { char: 'a', color: 'rgb(1 2 3)', luminance: 0, background: 'rgb(9 8 7)' },
    { char: 'b', color: 'rgb(4 5 6)', luminance: 0 },
  ]])

  it('fills the cell background then calls the painter per cell in place of fillText', () => {
    const { ctx, calls } = fakeCtx()
    const painted: Array<{ char: string; x: number; y: number; w: number; h: number }> = []
    drawArtworkToCanvas(art, ctx as unknown as CanvasRenderingContext2D, {
      background: null,
      scale: 1,
      cellPainter: (_ctx, cell, x, y, w, h) => painted.push({ char: cell.char, x, y, w, h }),
    })
    // Painter invoked once per cell; the default fillText path is bypassed.
    expect(painted.length).toBe(2)
    expect(calls.fillText.length).toBe(0)
    // Only the cell that has a background produced a fill, with the cell box + color.
    expect(calls.fillRect.length).toBe(1)
    const metrics = artworkMetrics(art, 1)
    expect(calls.fillRect[0]).toMatchObject({
      x: metrics.padding, y: metrics.padding, w: metrics.cellWidth, h: metrics.lineHeight, style: 'rgb(9 8 7)',
    })
    expect(painted[0]).toMatchObject({
      char: 'a', x: metrics.padding, y: metrics.padding, w: metrics.cellWidth, h: metrics.lineHeight,
    })
  })

  it('falls back to fillText but still paints the background when no painter is given', () => {
    const { ctx, calls } = fakeCtx()
    drawArtworkToCanvas(art, ctx as unknown as CanvasRenderingContext2D, { background: null, scale: 1 })
    expect(calls.fillText.length).toBe(2)
    expect(calls.fillRect.length).toBe(1) // only the backgrounded cell
    expect(calls.fillText[0]).toMatchObject({ text: 'a', style: 'rgb(1 2 3)' })
  })
})
