import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Dimensions, type RenderSettings } from '../types'
import { cssRgb } from '../color'
import { renderPixels } from './pixels'

// renderPixels reads colorMode, not mode, so the base mode is irrelevant here.
// Leaving it as the default keeps this file type-clean regardless of when the
// 'pixels' id is added to the GlyphMode union by the registry wiring.
function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, ...overrides }
}

// Vertical split: top half is one color, bottom half another. With dims.rows = 1
// the two sample rows (rows * 2) land squarely on the two halves, so a cell's
// foreground samples the top color and its background samples the bottom.
function split(
  width: number,
  height: number,
  top: [number, number, number],
  bottom: [number, number, number],
): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    const [r, g, b] = y < height / 2 ? top : bottom
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      data[i] = r
      data[i + 1] = g
      data[i + 2] = b
      data[i + 3] = 255
    }
  }
  return { width, height, data } as ImageData
}

function solid(width: number, height: number, value: number): ImageData {
  return split(width, height, [value, value, value], [value, value, value])
}

const WHITE: [number, number, number] = [255, 255, 255]
const BLACK: [number, number, number] = [0, 0, 0]

describe('renderPixels', () => {
  it('emits columns x rows cells sampling 2x vertically', () => {
    const dims: Dimensions = { columns: 5, rows: 3 }
    const artwork = renderPixels(solid(20, 20, 128), settings({}), dims)
    expect(artwork.columns).toBe(5)
    expect(artwork.rowCount).toBe(3)
    expect(artwork.rows).toHaveLength(3)
    expect(artwork.rows.every((row) => row.length === 5)).toBe(true)
  })

  it('uses the upper half block glyph with a background on every cell', () => {
    const artwork = renderPixels(solid(16, 16, 200), settings({}), { columns: 4, rows: 2 })
    for (const cell of artwork.rows.flat()) {
      expect(cell.char).toBe('▀')
      expect(cell.background).toBeTypeOf('string')
    }
  })

  it('leaves cellAspect undefined so the default monospace metrics apply', () => {
    const artwork = renderPixels(solid(16, 16, 200), settings({}), { columns: 4, rows: 2 })
    expect(artwork.cellAspect).toBeUndefined()
  })

  it('is deterministic', () => {
    const image = split(16, 16, [210, 40, 90], [30, 120, 200])
    const config = settings({ colorMode: 'source' })
    const dims: Dimensions = { columns: 6, rows: 4 }
    expect(renderPixels(image, config, dims)).toEqual(renderPixels(image, config, dims))
  })

  it('mono maps top>=0.5 to foreground and bottom<0.5 to background', () => {
    const image = split(8, 8, WHITE, BLACK)
    const config = settings({ colorMode: 'mono', foreground: '#ffffff', background: '#000000' })
    const artwork = renderPixels(image, config, { columns: 4, rows: 1 })
    for (const cell of artwork.rows.flat()) {
      expect(cell.color).toBe('#ffffff')
      expect(cell.background).toBe('#000000')
    }
  })

  it('source mode preserves distinct top and bottom RGB', () => {
    const image = split(8, 8, [255, 0, 0], [0, 0, 255])
    const artwork = renderPixels(image, settings({ colorMode: 'source' }), { columns: 4, rows: 1 })
    for (const cell of artwork.rows.flat()) {
      expect(cell.color).toBe(cssRgb(255, 0, 0))
      expect(cell.background).toBe(cssRgb(0, 0, 255))
      expect(cell.color).not.toBe(cell.background)
    }
  })

  it('palette mode emits only palette members for both foreground and background', () => {
    const gameboy: Array<[number, number, number]> = [
      [15, 56, 15],
      [48, 98, 48],
      [139, 172, 15],
      [155, 188, 15],
    ]
    const members = new Set(gameboy.map(([r, g, b]) => cssRgb(r, g, b)))
    const image = split(12, 12, [200, 210, 40], [20, 60, 20])
    const artwork = renderPixels(
      image,
      settings({ colorMode: 'palette', palette: 'gameboy' }),
      { columns: 5, rows: 3 },
    )
    for (const cell of artwork.rows.flat()) {
      expect(members.has(cell.color)).toBe(true)
      expect(members.has(cell.background ?? '')).toBe(true)
    }
  })

  it('duotone produces intermediate mixed values, not just the endpoints', () => {
    const image = split(8, 8, [128, 128, 128], [64, 64, 64])
    const config = settings({
      colorMode: 'duotone',
      foreground: '#ffffff',
      background: '#000000',
      contrast: 0,
    })
    const artwork = renderPixels(image, config, { columns: 4, rows: 1 })
    for (const cell of artwork.rows.flat()) {
      expect(cell.color).toMatch(/^rgb\(/)
      expect(cell.color).not.toBe(cssRgb(0, 0, 0))
      expect(cell.color).not.toBe(cssRgb(255, 255, 255))
      expect(cell.background).not.toBe(cell.color)
    }
  })
})
