import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type DitherMode, type RenderSettings, type Sample } from './types'
import { BLUE_NOISE_MATRIX, DIFFUSION_MODES, ditherLuminance } from './dither'

function grid(values: number[][]): Sample[][] {
  return values.map((row) => row.map((luminance) => ({ r: 0, g: 0, b: 0, a: 255, luminance })))
}

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, mode: 'ascii', ...overrides }
}

const ALL_MODES: DitherMode[] = [
  'none', 'bayer', 'floyd', 'atkinson', 'jarvis', 'stucki', 'sierra', 'burkes', 'bluenoise',
]

describe('ditherLuminance kernels', () => {
  it('exposes every error-diffusion kernel', () => {
    expect(DIFFUSION_MODES.sort()).toEqual(
      ['atkinson', 'burkes', 'floyd', 'jarvis', 'sierra', 'stucki'].sort(),
    )
  })

  for (const mode of ALL_MODES) {
    it(`is deterministic for ${mode}`, () => {
      const input = [
        [0.1, 0.4, 0.7, 0.9],
        [0.5, 0.2, 0.6, 0.3],
        [0.8, 0.35, 0.15, 0.55],
        [0.25, 0.65, 0.45, 0.85],
      ]
      const a = ditherLuminance(grid(input), settings({ dither: mode }), 4)
      const b = ditherLuminance(grid(input), settings({ dither: mode }), 4)
      expect(a).toEqual(b)
    })

    it(`keeps the dark endpoint below mid for ${mode}`, () => {
      const dark = ditherLuminance(grid([[0, 0, 0, 0], [0, 0, 0, 0]]), settings({ dither: mode }), 2)
      for (const row of dark) for (const value of row) expect(value).toBeLessThan(0.5)
    })

    it(`keeps the light endpoint above mid for ${mode}`, () => {
      const light = ditherLuminance(grid([[1, 1, 1, 1], [1, 1, 1, 1]]), settings({ dither: mode }), 2)
      for (const row of light) for (const value of row) expect(value).toBeGreaterThan(0.5)
    })
  }

  const EXACT_ENDPOINT: DitherMode[] = ['none', ...DIFFUSION_MODES]
  for (const mode of EXACT_ENDPOINT) {
    it(`resolves endpoints exactly for ${mode}`, () => {
      const dark = ditherLuminance(grid([[0, 0], [0, 0]]), settings({ dither: mode }), 2)
      const light = ditherLuminance(grid([[1, 1], [1, 1]]), settings({ dither: mode }), 2)
      for (const row of dark) for (const value of row) expect(value).toBeCloseTo(0, 6)
      for (const row of light) for (const value of row) expect(value).toBeCloseTo(1, 6)
    })
  }

  it('quantizes to legal levels', () => {
    // Two levels means every output cell resolves to exactly 0 or 1.
    const input = [[0.2, 0.8, 0.55, 0.35], [0.9, 0.1, 0.6, 0.4]]
    for (const mode of DIFFUSION_MODES) {
      const result = ditherLuminance(grid(input), settings({ dither: mode }), 2)
      for (const row of result) for (const value of row) {
        expect(value === 0 || value === 1).toBe(true)
      }
    }
  })

  for (const mode of DIFFUSION_MODES) {
    it(`conserves average ink for ${mode}`, () => {
      // A correct error-diffusion kernel (right divisor and weights) reproduces the
      // input's average tone as the fraction of lit cells.
      const field = Array.from({ length: 12 }, () => new Array(12).fill(0.5))
      const result = ditherLuminance(grid(field), settings({ dither: mode }), 2)
      const mean = result.flat().reduce((sum, value) => sum + value, 0) / 144
      expect(mean).toBeGreaterThan(0.35)
      expect(mean).toBeLessThan(0.65)
    })
  }
})

describe('blue-noise matrix', () => {
  it('is a 16x16 permutation of 0..255', () => {
    expect(BLUE_NOISE_MATRIX.length).toBe(16)
    const flat = BLUE_NOISE_MATRIX.flat()
    expect(flat.length).toBe(256)
    const unique = new Set(flat)
    expect(unique.size).toBe(256)
    expect(Math.min(...flat)).toBe(0)
    expect(Math.max(...flat)).toBe(255)
  })

  it('orders a mid-gray field by the matrix ranking', () => {
    // With two levels, the ordered threshold splits mid-gray cells: cells with a
    // low matrix rank round up, high ranks round down, so both extremes appear.
    const field = Array.from({ length: 16 }, () => new Array(16).fill(0.5))
    const result = ditherLuminance(grid(field), settings({ dither: 'bluenoise' }), 2)
    const flat = result.flat()
    expect(Math.max(...flat)).toBeGreaterThan(0.5)
    expect(Math.min(...flat)).toBeLessThan(0.5)
  })
})
