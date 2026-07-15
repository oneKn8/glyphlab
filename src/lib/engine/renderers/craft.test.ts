import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type CraftId, type GlyphCell, type RenderSettings } from '../types'
import { CRAFT_PALETTES, KNIT_GAUGE } from '../craft-palettes'
import { perceivedLuminance } from '../color'
import { targetDimensions } from '../sampling'
import { GLYPH_CELL_ASPECT, GLYPH_LINE_HEIGHT } from '../../raster'
import { craftPainter, renderCraft } from './craft'

const CRAFTS: CraftId[] = ['lego', 'perler', 'stitch', 'knit', 'mc']

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, colorMode: 'source', ...overrides }
}

// A colorful duck-typed ImageData: a hue/tone sweep so a render exercises many
// palette entries rather than collapsing to one color.
function sweep(width: number, height: number): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      data[i] = (x * 11 + y * 3) % 256
      data[i + 1] = (y * 13 + 40) % 256
      data[i + 2] = (x * 5 + y * 17 + 80) % 256
      data[i + 3] = 255
    }
  }
  return { width, height, data } as ImageData
}

function paletteHexes(craft: CraftId): Set<string> {
  return new Set(CRAFT_PALETTES[craft].colors.map((c) => c.hex))
}

describe('renderCraft quantization and bill of materials', () => {
  it('renders every cell to a palette color (full block, hex color, no background)', () => {
    for (const craft of CRAFTS) {
      const art = renderCraft(sweep(40, 40), settings({ mode: craft, columns: 32 }), craft)
      const hexes = paletteHexes(craft)
      for (const cell of art.rows.flat()) {
        expect(cell.char).toBe('█')
        expect(hexes.has(cell.color)).toBe(true)
        expect(cell.background).toBeUndefined()
      }
    }
  })

  it('attaches a craft report whose counts sum exactly to columns x rows', () => {
    for (const craft of CRAFTS) {
      const art = renderCraft(sweep(48, 32), settings({ mode: craft, columns: 36 }), craft)
      const report = art.craft!
      expect(report).toBeDefined()
      expect(report.craft).toBe(craft)
      expect(report.totalCells).toBe(report.columns * report.rows)
      expect(report.totalCells).toBe(art.rowCount * art.columns)
      const sum = report.counts.reduce((total, c) => total + c.count, 0)
      expect(sum).toBe(report.totalCells)
    }
  })

  it('lists used colors only, sorted by descending count, each a palette member', () => {
    for (const craft of CRAFTS) {
      const art = renderCraft(sweep(50, 50), settings({ mode: craft, columns: 40 }), craft)
      const report = art.craft!
      const hexes = paletteHexes(craft)
      const usedInGrid = new Set(art.rows.flat().map((c) => c.color))
      for (let i = 0; i < report.counts.length; i += 1) {
        const entry = report.counts[i]
        expect(entry.count).toBeGreaterThan(0)
        expect(hexes.has(entry.hex)).toBe(true)
        expect(usedInGrid.has(entry.hex)).toBe(true)
        if (i > 0) expect(report.counts[i - 1].count).toBeGreaterThanOrEqual(entry.count)
      }
      // every color present in the grid appears exactly once in the report
      expect(report.counts.length).toBe(usedInGrid.size)
    }
  })

  it('is deterministic', () => {
    const a = renderCraft(sweep(32, 32), settings({ mode: 'lego', columns: 24 }), 'lego')
    const b = renderCraft(sweep(32, 32), settings({ mode: 'lego', columns: 24 }), 'lego')
    expect(a.rows.flat().map((c) => c.color)).toEqual(b.rows.flat().map((c) => c.color))
    expect(a.craft!.counts).toEqual(b.craft!.counts)
  })
})

describe('renderCraft physical dimensions', () => {
  it('computes LEGO plate size from the 8mm cell (48 columns = 384mm)', () => {
    const art = renderCraft(sweep(64, 64), settings({ mode: 'lego', columns: 48 }), 'lego')
    expect(art.craft!.columns).toBe(48)
    expect(art.craft!.physical.widthMm).toBe(384)
    expect(art.craft!.physical.label).toContain('cm')
  })

  it('computes Perler bead size from the 5mm cell', () => {
    const art = renderCraft(sweep(64, 64), settings({ mode: 'perler', columns: 58 }), 'perler')
    expect(art.craft!.physical.widthMm).toBe(58 * 5)
  })

  it('computes cross-stitch size from the aida count (90 columns at 14ct = 6.43in)', () => {
    const art = renderCraft(sweep(64, 64), settings({ mode: 'stitch', columns: 90, aidaCount: 14 }), 'stitch')
    const widthInches = art.craft!.physical.widthMm / 25.4
    expect(widthInches).toBeCloseTo(6.43, 2)
    expect(art.craft!.physical.label).toContain('14-count')
  })

  it('honors a different aida count in the physical size', () => {
    const at11 = renderCraft(sweep(64, 64), settings({ mode: 'stitch', columns: 88, aidaCount: 11 }), 'stitch')
    const at18 = renderCraft(sweep(64, 64), settings({ mode: 'stitch', columns: 88, aidaCount: 18 }), 'stitch')
    // finer aida (higher count) packs the same stitches into a smaller cloth.
    expect(at18.craft!.physical.widthMm).toBeLessThan(at11.craft!.physical.widthMm)
  })

  it('reports Minecraft size in blocks', () => {
    const art = renderCraft(sweep(64, 64), settings({ mode: 'mc', columns: 64 }), 'mc')
    expect(art.craft!.physical.label).toContain('blocks')
  })

  it('uses knit gauge wording in the label', () => {
    const art = renderCraft(sweep(64, 64), settings({ mode: 'knit', columns: 60 }), 'knit')
    expect(art.craft!.physical.label).toContain('sts')
    expect(art.craft!.physical.label).toContain('10 cm')
  })
})

describe('targetDimensions craft aspects', () => {
  const square = { width: 100, height: 100 }

  it('gives craft square modes a 1.0 aspect (rows == columns for a square source)', () => {
    for (const mode of ['lego', 'perler', 'stitch', 'mc'] as const) {
      const dims = targetDimensions(square.width, square.height, { mode, columns: 50 })
      expect(dims.rows).toBe(50)
    }
  })

  it('gives knit the gauge ratio (rows > stitches: a stitch is wider than tall)', () => {
    // The correction must be the RECIPROCAL of the old 0.78 stitch aspect, i.e.
    // rows/stitches = 26/20 = 1.3, so a square source knits up square.
    const dims = targetDimensions(square.width, square.height, { mode: 'knit', columns: 50 })
    expect(dims.rows).toBe(Math.round(50 * (KNIT_GAUGE.rows / KNIT_GAUGE.stitches)))
    expect(dims.rows).toBeGreaterThan(dims.columns)
  })

  it('gives pixels the rasterizer cell ratio, not double it (square on screen)', () => {
    // pixels emits `rows` full-height lines; the 2x vertical subsampling is
    // internal, so the correction is the exact cell ratio, ~0.554, not 1.04.
    const dims = targetDimensions(square.width, square.height, { mode: 'pixels', columns: 50 })
    expect(dims.rows).toBe(Math.round(50 * (GLYPH_CELL_ASPECT / GLYPH_LINE_HEIGHT)))
    // A square source must display near-square: rows * lineHeight ~ cols * cellWidth.
    const displayAspect = (dims.rows * GLYPH_LINE_HEIGHT) / (dims.columns * GLYPH_CELL_ASPECT)
    expect(displayAspect).toBeGreaterThan(0.95)
    expect(displayAspect).toBeLessThan(1.05)
  })

  it('leaves text and emoji aspects unchanged', () => {
    expect(targetDimensions(square.width, square.height, { mode: 'ascii', columns: 50 }).rows).toBe(Math.round(50 * 0.52))
    expect(targetDimensions(square.width, square.height, { mode: 'emoji', columns: 50 }).rows).toBe(Math.round(50 * 0.95))
  })
})

describe('renderCraft cell aspect and quantized luminance', () => {
  it('tags square crafts with cellAspect 1.0 and knit with the gauge ratio', () => {
    for (const mode of ['lego', 'perler', 'stitch', 'mc'] as const) {
      const art = renderCraft(sweep(40, 40), settings({ mode, columns: 24 }), mode)
      expect(art.cellAspect).toBe(1.0)
    }
    const knit = renderCraft(sweep(40, 40), settings({ mode: 'knit', columns: 24 }), 'knit')
    expect(knit.cellAspect).toBeCloseTo(KNIT_GAUGE.rows / KNIT_GAUGE.stitches, 10)
  })

  it('a square source in knit finishes near-square (physical W/H within 5%)', () => {
    const art = renderCraft(sweep(100, 100), settings({ mode: 'knit', columns: 60 }), 'knit')
    const { widthMm, heightMm } = art.craft!.physical
    expect(widthMm / heightMm).toBeGreaterThan(0.95)
    expect(widthMm / heightMm).toBeLessThan(1.05)
  })

  it('stores each cell the quantized palette color luminance, not the source sample', () => {
    for (const craft of CRAFTS) {
      const art = renderCraft(sweep(48, 48), settings({ mode: craft, columns: 32 }), craft)
      const byHex = new Map(CRAFT_PALETTES[craft].colors.map((c) => [c.hex, c.hex]))
      for (const cell of art.rows.flat()) {
        const hex = byHex.get(cell.color)!
        const r = parseInt(hex.slice(1, 3), 16)
        const g = parseInt(hex.slice(3, 5), 16)
        const b = parseInt(hex.slice(5, 7), 16)
        expect(cell.luminance).toBeCloseTo(perceivedLuminance(r, g, b), 10)
      }
    }
  })
})

// Duck-typed recording context: counts the primitive calls each painter makes so
// per-craft drawing can be asserted without a real canvas.
function recordingCtx() {
  const calls = { fillRect: 0, arc: 0, stroke: 0, fill: 0, moveTo: 0, lineTo: 0, beginPath: 0, closePath: 0 }
  const ctx = {
    fillStyle: '' as unknown,
    strokeStyle: '' as unknown,
    lineWidth: 0,
    lineCap: '' as unknown,
    fillRect() { calls.fillRect += 1 },
    arc() { calls.arc += 1 },
    stroke() { calls.stroke += 1 },
    fill() { calls.fill += 1 },
    moveTo() { calls.moveTo += 1 },
    lineTo() { calls.lineTo += 1 },
    beginPath() { calls.beginPath += 1 },
    closePath() { calls.closePath += 1 },
  }
  return { ctx, calls }
}

function paint(craft: CraftId) {
  const { ctx, calls } = recordingCtx()
  const cell: GlyphCell = { char: '█', color: '#3366cc', luminance: 0.5 }
  craftPainter(craft)(ctx as unknown as CanvasRenderingContext2D, cell, 0, 0, 10, 10)
  return calls
}

describe('craftPainter primitive signatures', () => {
  it('LEGO draws a plate rect plus a stud circle', () => {
    const c = paint('lego')
    expect(c.fillRect).toBeGreaterThanOrEqual(1)
    expect(c.arc).toBeGreaterThanOrEqual(1)
  })

  it('Perler draws a bead donut (rings) with no cell rect', () => {
    const c = paint('perler')
    expect(c.arc).toBeGreaterThanOrEqual(2)
    expect(c.fillRect).toBe(0)
  })

  it('cross-stitch strokes an X over a cloth rect', () => {
    const c = paint('stitch')
    expect(c.fillRect).toBeGreaterThanOrEqual(1)
    expect(c.stroke).toBeGreaterThanOrEqual(1)
    expect(c.lineTo).toBeGreaterThanOrEqual(2)
    expect(c.arc).toBe(0)
  })

  it('knit fills a V chevron path (no strokes, no arcs)', () => {
    const c = paint('knit')
    expect(c.lineTo).toBeGreaterThanOrEqual(2)
    expect(c.fill).toBeGreaterThanOrEqual(1)
    expect(c.stroke).toBe(0)
    expect(c.arc).toBe(0)
  })

  it('Minecraft draws a flat block with bevel edges (rects only)', () => {
    const c = paint('mc')
    expect(c.fillRect).toBeGreaterThanOrEqual(2)
    expect(c.arc).toBe(0)
    expect(c.stroke).toBe(0)
    expect(c.lineTo).toBe(0)
  })

  it('gives every craft a distinct painter', () => {
    const painters = CRAFTS.map((craft) => craftPainter(craft))
    expect(new Set(painters).size).toBe(CRAFTS.length)
  })
})
