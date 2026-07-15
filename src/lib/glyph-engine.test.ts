import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, renderGlyphs, targetDimensions, type RenderSettings } from './glyph-engine'

function solidImage(width: number, height: number, value: number) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < data.length; index += 4) {
    data[index] = value
    data[index + 1] = value
    data[index + 2] = value
    data[index + 3] = 255
  }
  return { width, height, data } as ImageData
}

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, contrast: 0, ...overrides }
}

describe('targetDimensions', () => {
  it('corrects for narrow monospace character cells', () => {
    expect(targetDimensions(100, 100, { mode: 'ascii', columns: 40 })).toEqual({ columns: 40, rows: 21 })
  })

  it('uses near-square emoji cells', () => {
    expect(targetDimensions(100, 100, { mode: 'emoji', columns: 20 })).toEqual({ columns: 20, rows: 19 })
  })
})

describe('renderGlyphs', () => {
  it('packs a fully lit 2×4 sample into a full Braille cell', () => {
    const artwork = renderGlyphs(solidImage(16, 4, 255), settings({ mode: 'braille', columns: 8, threshold: 0.5 }))
    expect(artwork.rows[0][0].char).toBe('⣿')
    expect(artwork.columns).toBe(8)
  })

  it('packs a dark sample into a blank Braille pattern', () => {
    const artwork = renderGlyphs(solidImage(16, 4, 0), settings({ mode: 'braille', columns: 8, threshold: 0.5 }))
    expect(artwork.rows[0][0].char.codePointAt(0)).toBe(0x2800)
  })

  it('selects darker and lighter ends of an ASCII ramp', () => {
    const dark = renderGlyphs(solidImage(16, 4, 0), settings({ mode: 'ascii', columns: 8 }))
    const light = renderGlyphs(solidImage(16, 4, 255), settings({ mode: 'ascii', columns: 8 }))
    expect(dark.rows[0][0].char).toBe(' ')
    expect(light.rows[0][0].char).toBe('@')
  })

  it('uses the supplied custom ramp', () => {
    const artwork = renderGlyphs(solidImage(16, 4, 255), settings({ mode: 'custom', columns: 8, customRamp: ' +#' }))
    expect(artwork.rows[0][0].char).toBe('#')
  })

  it('falls back to density mapping for structure mode without a browser canvas', () => {
    // buildGlyphAtlas needs a canvas; in the Node test environment it is
    // unavailable, so structure mapping must degrade to density, not throw.
    const light = renderGlyphs(solidImage(16, 4, 255), settings({ mode: 'ascii', columns: 8, mapping: 'structure' }))
    const dark = renderGlyphs(solidImage(16, 4, 0), settings({ mode: 'ascii', columns: 8, mapping: 'structure' }))
    expect(light.rows[0][0].char).toBe('@')
    expect(dark.rows[0][0].char).toBe(' ')
    expect(light.columns).toBe(8)
  })
})
