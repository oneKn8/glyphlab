import { describe, expect, it } from 'vitest'
import { computeFidelity, pearson } from './fidelity'
import { DEFAULT_SETTINGS, renderGlyphs, type GlyphArtwork, type RenderSettings } from './engine'

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, contrast: 0, dither: 'none', ...overrides }
}

function gradientImage(width: number, height: number): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = Math.round((x / Math.max(1, width - 1)) * 255)
      const index = (y * width + x) * 4
      data[index] = value
      data[index + 1] = value
      data[index + 2] = value
      data[index + 3] = 255
    }
  }
  return { width, height, data } as ImageData
}

function solidImage(width: number, height: number, value: number): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = value
    data[i + 1] = value
    data[i + 2] = value
    data[i + 3] = 255
  }
  return { width, height, data } as ImageData
}

function mapLuminance(artwork: GlyphArtwork, fn: (lum: number) => number): GlyphArtwork {
  return {
    ...artwork,
    rows: artwork.rows.map((row) => row.map((cell) => ({ ...cell, luminance: fn(cell.luminance) }))),
  }
}

describe('pearson', () => {
  it('returns 1 for identical series', () => {
    expect(pearson([0, 1, 2, 3], [0, 1, 2, 3])).toBeCloseTo(1, 10)
  })

  it('returns -1 for a negated series', () => {
    expect(pearson([0, 1, 2, 3], [3, 2, 1, 0])).toBeCloseTo(-1, 10)
  })

  it('returns null when a series is flat', () => {
    expect(pearson([1, 1, 1, 1], [0, 1, 2, 3])).toBeNull()
    expect(pearson([0, 1, 2, 3], [2, 2, 2, 2])).toBeNull()
  })

  it('returns null for empty input', () => {
    expect(pearson([], [])).toBeNull()
  })
})

describe('computeFidelity', () => {
  const cfg = settings({ mode: 'ascii', columns: 24 })
  const source = gradientImage(120, 60)

  it('scores 100 when the artwork luminance matches the source', () => {
    const artwork = renderGlyphs(source, cfg)
    const result = computeFidelity(artwork, source, cfg)
    expect(result.score).toBe(100)
    expect(result.correlation).toBeCloseTo(1, 6)
    expect(result.label).toBe('Faithful')
    expect(result.meaningful).toBe(true)
    expect(result.cells).toBeGreaterThan(0)
  })

  it('scores near zero for an inverted artwork', () => {
    const artwork = renderGlyphs(source, cfg)
    const inverted = mapLuminance(artwork, (lum) => 1 - lum)
    const result = computeFidelity(inverted, source, cfg)
    expect(result.score).toBe(0)
    expect(result.correlation).toBeLessThan(-0.9)
    expect(result.label).toBe('No correspondence')
  })

  it('treats a flat source rendered flat as faithful (defined edge case)', () => {
    const flat = solidImage(80, 40, 128)
    const artwork = renderGlyphs(flat, cfg)
    const result = computeFidelity(artwork, flat, cfg)
    expect(result.correlation).toBeNull()
    expect(result.meaningful).toBe(false)
    expect(result.score).toBe(100)
    expect(result.label).toBe('Faithful (flat)')
  })

  it('scores zero when the source is flat but the artwork is not', () => {
    const flat = solidImage(80, 40, 128)
    const base = renderGlyphs(flat, cfg)
    const varied = { ...base, rows: base.rows.map((row, y) => row.map((cell, x) => ({ ...cell, luminance: (x + y) / 50 }))) }
    const result = computeFidelity(varied, flat, cfg)
    expect(result.correlation).toBeNull()
    expect(result.meaningful).toBe(false)
    expect(result.score).toBe(0)
  })

  it('scores zero when the artwork is flat but the source is not', () => {
    const artwork = mapLuminance(renderGlyphs(source, cfg), () => 0.5)
    const result = computeFidelity(artwork, source, cfg)
    expect(result.correlation).toBeNull()
    expect(result.score).toBe(0)
  })

  it('scores near zero for a render made with invert on', () => {
    // The reference is sampled with invert forced off, so an inverted render
    // anti-correlates with the true source tone and reads as no fidelity.
    const invertCfg = settings({ mode: 'ascii', columns: 24, invert: true })
    const artwork = renderGlyphs(source, invertCfg)
    const result = computeFidelity(artwork, source, invertCfg)
    expect(result.correlation).toBeLessThan(-0.9)
    expect(result.score).toBe(0)
    expect(result.label).toBe('No correspondence')
  })

  it('is unchanged with invert off: a faithful render still scores 100', () => {
    const artwork = renderGlyphs(source, cfg)
    const result = computeFidelity(artwork, source, cfg)
    expect(result.score).toBe(100)
    expect(result.correlation).toBeCloseTo(1, 6)
  })

  it('handles a zero-cell artwork without throwing', () => {
    const empty: GlyphArtwork = { rows: [], text: '', columns: 0, rowCount: 0, sourceAspect: 1 }
    const result = computeFidelity(empty, source, cfg)
    expect(result.score).toBe(0)
    expect(result.cells).toBe(0)
  })

  it('measures real quantization loss for a craft render (not a structural 100)', () => {
    // A color-rich source forced into the 26-shade knit yarn palette loses tone,
    // so the meter must read a real correlation below 100 - the craft renderer
    // now stores each cell the quantized color luminance, not the source sample
    // (which would byte-match the reference and pin the score at 100 forever).
    const data = new Uint8ClampedArray(80 * 80 * 4)
    for (let y = 0; y < 80; y += 1) {
      for (let x = 0; x < 80; x += 1) {
        const i = (y * 80 + x) * 4
        data[i] = Math.round((x / 79) * 255)
        data[i + 1] = Math.round((y / 79) * 255)
        data[i + 2] = Math.round(((x + y) / 158) * 255)
        data[i + 3] = 255
      }
    }
    const colorSource = { width: 80, height: 80, data } as ImageData
    const craftCfg = settings({ mode: 'knit', columns: 40, colorMode: 'source' })
    const artwork = renderGlyphs(colorSource, craftCfg)
    const result = computeFidelity(artwork, colorSource, craftCfg)
    expect(result.meaningful).toBe(true)
    expect(result.correlation).not.toBeNull()
    expect(result.score).toBeLessThan(100)
    expect(result.score).toBeGreaterThan(80)
  })
})
