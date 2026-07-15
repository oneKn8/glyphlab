import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type RenderSettings } from '../types'
import { targetDimensions } from '../sampling'
import { directionGlyph, renderContour } from './contour'

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, mode: 'contour', contrast: 0, threshold: 0.3, ...overrides }
}

// Build a grayscale image from a per-pixel intensity function (0..255).
function makeImage(width: number, height: number, fn: (x: number, y: number) => number): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4
      const value = fn(x, y)
      data[index] = value
      data[index + 1] = value
      data[index + 2] = value
      data[index + 3] = 255
    }
  }
  return { width, height, data } as ImageData
}

function chars(image: ImageData, opts: Partial<RenderSettings>) {
  const config = settings(opts)
  const dims = targetDimensions(image.width, image.height, config)
  return renderContour(image, config, dims).rows.flat().map((cell) => cell.char)
}

describe('directionGlyph', () => {
  it('maps gradient orientations to line glyphs in screen space', () => {
    expect(directionGlyph(0)).toBe('|') // horizontal gradient -> vertical contour
    expect(directionGlyph(Math.PI / 2)).toBe('-') // vertical gradient -> horizontal contour
    expect(directionGlyph(Math.PI / 4)).toBe('/') // down-right gradient
    expect(directionGlyph((3 * Math.PI) / 4)).toBe('\\') // down-left gradient
  })
})

describe('renderContour', () => {
  it('draws vertical strokes along a vertical edge', () => {
    const image = makeImage(48, 48, (x) => (x < 24 ? 0 : 255))
    expect(chars(image, { columns: 24 })).toContain('|')
  })

  it('draws horizontal strokes along a horizontal edge', () => {
    const image = makeImage(48, 48, (_, y) => (y < 24 ? 0 : 255))
    expect(chars(image, { columns: 24 })).toContain('-')
  })

  it('draws a diagonal stroke along a diagonal edge', () => {
    const image = makeImage(48, 48, (x, y) => (x + y < 48 ? 0 : 255))
    const glyphs = chars(image, { columns: 24 })
    expect(glyphs.includes('/') || glyphs.includes('\\')).toBe(true)
  })

  it('falls back to faint fill where there is no edge', () => {
    const flat = makeImage(48, 48, () => 40)
    const glyphs = chars(flat, { columns: 24 })
    expect(glyphs.every((char) => char === ' ' || char === '.' || char === ':')).toBe(true)
  })
})
