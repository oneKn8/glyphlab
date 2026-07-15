import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type RenderSettings } from '../types'
import { lruGet, lruSet, normalizeGlyphAtlas, renderStructural, type GlyphAtlas } from './structural'

// Grid strings use '1' for full coverage, '5' for half, anything else for none.
function gridFrom(rows: string[]): number[] {
  const out: number[] = []
  for (const row of rows) {
    for (const cell of row) out.push(cell === '1' ? 1 : cell === '5' ? 0.5 : 0)
  }
  return out
}

function makeAtlas(entries: Array<{ char: string; rows: string[] }>): GlyphAtlas {
  const cellHeight = entries[0].rows.length
  const cellWidth = entries[0].rows[0].length
  const chars = entries.map((entry) => entry.char)
  const rawGrids = entries.map((entry) => gridFrom(entry.rows))
  return normalizeGlyphAtlas(chars, rawGrids, cellWidth, cellHeight, 'test')
}

// A 24x3 grayscale image with 8 columns of 3x3 cells maps one image pixel to one
// subcell, giving exact control over every subcell of every output cell.
const IMAGE_WIDTH = 24
const IMAGE_HEIGHT = 3

function makeImage(valueAt: (x: number, y: number) => number): ImageData {
  const data = new Uint8ClampedArray(IMAGE_WIDTH * IMAGE_HEIGHT * 4)
  for (let y = 0; y < IMAGE_HEIGHT; y += 1) {
    for (let x = 0; x < IMAGE_WIDTH; x += 1) {
      const value = valueAt(x, y)
      const index = (y * IMAGE_WIDTH + x) * 4
      data[index] = value
      data[index + 1] = value
      data[index + 2] = value
      data[index + 3] = 255
    }
  }
  return { width: IMAGE_WIDTH, height: IMAGE_HEIGHT, data } as ImageData
}

function settings(overrides: Partial<RenderSettings> = {}): RenderSettings {
  return { ...DEFAULT_SETTINGS, contrast: 0, columns: 8, mapping: 'structure', ...overrides }
}

function everyChar(artwork: { rows: { char: string }[][] }): Set<string> {
  const chars = new Set<string>()
  for (const row of artwork.rows) for (const cell of row) chars.add(cell.char)
  return chars
}

// ' ' empty, '|' vertical bar, '-' horizontal bar, 'X' diagonal checkerboard,
// '#' fully dense.
const shapeAtlas = makeAtlas([
  { char: ' ', rows: ['000', '000', '000'] },
  { char: '|', rows: ['010', '010', '010'] },
  { char: '-', rows: ['000', '111', '000'] },
  { char: 'X', rows: ['101', '010', '101'] },
  { char: '#', rows: ['111', '111', '111'] },
])

describe('renderStructural matching', () => {
  it('recovers a vertical bar from a vertical stripe', () => {
    const image = makeImage((x) => (x % 3 === 1 ? 255 : 0))
    const artwork = renderStructural(image, settings(), shapeAtlas)
    expect(artwork.columns).toBe(8)
    expect(artwork.rowCount).toBe(1)
    expect(everyChar(artwork)).toEqual(new Set(['|']))
  })

  it('recovers a horizontal bar from a horizontal stripe', () => {
    const image = makeImage((_x, y) => (y === 1 ? 255 : 0))
    const artwork = renderStructural(image, settings(), shapeAtlas)
    expect(everyChar(artwork)).toEqual(new Set(['-']))
  })

  it('maps a solid-light cell to the densest glyph', () => {
    const artwork = renderStructural(makeImage(() => 255), settings(), shapeAtlas)
    expect(everyChar(artwork)).toEqual(new Set(['#']))
  })

  it('maps a solid-dark cell to the empty glyph', () => {
    const artwork = renderStructural(makeImage(() => 0), settings(), shapeAtlas)
    expect(everyChar(artwork)).toEqual(new Set([' ']))
  })

  it('emphasizes the cell center over the corners', () => {
    // Only the center subcell is lit. A glyph matching the center (differing at a
    // corner) must beat one differing at the center, even with an equal count of
    // mismatched subcells and equal mean coverage.
    const centerAtlas = makeAtlas([
      { char: '+', rows: ['100', '010', '000'] },
      { char: ' ', rows: ['000', '000', '000'] },
    ])
    const image = makeImage((x, y) => (x % 3 === 1 && y === 1 ? 255 : 0))
    const artwork = renderStructural(image, settings(), centerAtlas)
    expect(everyChar(artwork)).toEqual(new Set(['+']))
  })

  it('resolves a flat midtone to a density-matched glyph, not a shape', () => {
    const densityAtlas = makeAtlas([
      { char: ' ', rows: ['000', '000', '000'] },
      { char: '▒', rows: ['555', '555', '555'] },
      { char: '#', rows: ['111', '111', '111'] },
      { char: '|', rows: ['010', '010', '010'] },
    ])
    const artwork = renderStructural(makeImage(() => 128), settings(), densityAtlas)
    expect(everyChar(artwork)).toEqual(new Set(['▒']))
  })

  it('throws on an empty atlas', () => {
    const empty: GlyphAtlas = { chars: [], cellWidth: 3, cellHeight: 3, grids: [], means: [], fontKey: 'empty' }
    expect(() => renderStructural(makeImage(() => 0), settings(), empty)).toThrow()
  })
})

describe('atlas cache LRU', () => {
  it('evicts the oldest entries once the bound is exceeded', () => {
    const cache = new Map<string, number>()
    for (let i = 0; i < 5; i += 1) lruSet(cache, `k${i}`, i, 3)
    // Only the three newest keys survive; k0 and k1 were evicted in insertion order.
    expect([...cache.keys()]).toEqual(['k2', 'k3', 'k4'])
    expect(cache.size).toBe(3)
  })

  it('refreshes recency on read so a touched key survives eviction', () => {
    const cache = new Map<string, number>()
    lruSet(cache, 'a', 1, 3)
    lruSet(cache, 'b', 2, 3)
    lruSet(cache, 'c', 3, 3)
    // Touch 'a' so it is now the most recently used, not the oldest.
    expect(lruGet(cache, 'a')).toBe(1)
    lruSet(cache, 'd', 4, 3) // overflow: the oldest ('b') is evicted, not 'a'
    expect([...cache.keys()]).toEqual(['c', 'a', 'd'])
    expect(cache.has('b')).toBe(false)
  })

  it('returns undefined for a missing key without disturbing order', () => {
    const cache = new Map<string, number>()
    lruSet(cache, 'a', 1, 3)
    lruSet(cache, 'b', 2, 3)
    expect(lruGet(cache, 'missing')).toBeUndefined()
    expect([...cache.keys()]).toEqual(['a', 'b'])
  })
})

describe('normalizeGlyphAtlas', () => {
  it('rescales raw coverage so the atlas spans [0,1] and reports means', () => {
    const atlas = normalizeGlyphAtlas(
      ['a', 'b'],
      [
        [0.2, 0.2, 0.2, 0.2],
        [0.2, 0.6, 0.6, 0.6],
      ],
      2,
      2,
      'k',
    )
    expect(atlas.grids[0]).toEqual([0, 0, 0, 0])
    expect(atlas.grids[1]).toEqual([0, 1, 1, 1])
    expect(atlas.means[0]).toBeCloseTo(0, 10)
    expect(atlas.means[1]).toBeCloseTo(0.75, 10)
  })

  it('collapses a degenerate all-equal atlas to zeros without dividing by zero', () => {
    const atlas = normalizeGlyphAtlas(['a'], [[0.4, 0.4, 0.4, 0.4]], 2, 2, 'k')
    expect(atlas.grids[0]).toEqual([0, 0, 0, 0])
    expect(atlas.means[0]).toBe(0)
  })

  it('makes matching invariant to overall font darkness', () => {
    const shapes = [
      { char: '|', rows: ['010', '010', '010'] },
      { char: '#', rows: ['111', '111', '111'] },
      { char: ' ', rows: ['000', '000', '000'] },
    ]
    const chars = shapes.map((shape) => shape.char)
    const bright = shapes.map((shape) => gridFrom(shape.rows))
    // Same shapes rasterized by a lighter font: every coverage value shifted and
    // scaled by one affine transform.
    const faint = bright.map((grid) => grid.map((value) => value * 0.4 + 0.2))
    const atlasBright = normalizeGlyphAtlas(chars, bright, 3, 3, 'bright')
    const atlasFaint = normalizeGlyphAtlas(chars, faint, 3, 3, 'faint')

    for (let k = 0; k < atlasBright.grids.length; k += 1) {
      for (let i = 0; i < atlasBright.grids[k].length; i += 1) {
        expect(atlasFaint.grids[k][i]).toBeCloseTo(atlasBright.grids[k][i], 10)
      }
    }

    const image = makeImage((x) => (x % 3 === 1 ? 255 : 0))
    const brightResult = renderStructural(image, settings(), atlasBright)
    const faintResult = renderStructural(image, settings(), atlasFaint)
    expect(everyChar(brightResult)).toEqual(new Set(['|']))
    expect(everyChar(faintResult)).toEqual(everyChar(brightResult))
  })
})
