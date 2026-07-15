import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type RenderSettings } from '../types'
import { graphemes, targetDimensions } from '../sampling'
import { MODE_GLYPHS } from '../../message-safe'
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

describe('MODE_GLYPHS.contour stays in sync with the renderer', () => {
  const declared = new Set(graphemes(MODE_GLYPHS.contour))
  const BLANK = '⠀'

  it('declares every glyph the renderer can emit', () => {
    const images = [
      makeImage(48, 48, (x) => (x < 24 ? 0 : 255)),           // vertical edge
      makeImage(48, 48, (_x, y) => (y < 24 ? 0 : 255)),       // horizontal edge
      makeImage(48, 48, (x, y) => (x + y < 48 ? 0 : 255)),    // diagonal edge
      makeImage(48, 48, (x, y) => ((x < 24) === (y < 24) ? 0 : 255)), // crossing edges
      makeImage(48, 48, () => 40),                            // dark faint fill
      makeImage(48, 48, () => 220),                           // bright faint fill
    ]
    const emitted = new Set<string>()
    for (const image of images) for (const char of chars(image, { columns: 24 })) emitted.add(char)
    for (const char of emitted) expect(declared.has(char)).toBe(true)
  })

  it('declares exactly the real contour vocabulary (no phantom glyphs)', () => {
    // The historical entry declared '#' (never emitted) and omitted ':' (emitted
    // by the bright fill ramp). The declared set, minus the message-safe blank
    // sentinel, must equal the renderer's true glyph vocabulary.
    const vocabulary = new Set([' ', '.', ':', '-', '/', '|', '\\', '+'])
    expect(declared.has('#')).toBe(false)
    expect(new Set([...declared].filter((char) => char !== BLANK))).toEqual(vocabulary)
  })

  it('actually emits the restored ":" fill glyph on a bright flat field', () => {
    const bright = makeImage(48, 48, () => 220)
    expect(chars(bright, { columns: 24 })).toContain(':')
  })
})
