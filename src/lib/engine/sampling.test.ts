import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type RenderSettings, type Sample } from './types'
import { adjustSamples, equalizeLuminance, sobelField } from './sampling'

function lumGrid(values: number[][]): Sample[][] {
  return values.map((row) => row.map((luminance) => ({ r: 0, g: 0, b: 0, a: 255, luminance })))
}

describe('equalizeLuminance', () => {
  it('is monotonic: brighter input stays brighter or equal', () => {
    const input = [[0.05, 0.1, 0.2], [0.4, 0.42, 0.9]]
    const flatInput = input.flat()
    const result = equalizeLuminance(lumGrid(input)).flat().map((s) => s.luminance)
    for (let i = 0; i < flatInput.length; i += 1) {
      for (let j = 0; j < flatInput.length; j += 1) {
        if (flatInput[i] < flatInput[j]) expect(result[i]).toBeLessThanOrEqual(result[j] + 1e-9)
      }
    }
  })

  it('stretches a compressed range toward the full 0..1 span', () => {
    const input = [[0.4, 0.45, 0.5, 0.55, 0.6]]
    const result = equalizeLuminance(lumGrid(input)).flat().map((s) => s.luminance)
    expect(Math.min(...result)).toBeCloseTo(0, 6)
    expect(Math.max(...result)).toBeCloseTo(1, 6)
  })

  it('leaves a flat field unchanged (degenerate range is identity)', () => {
    // A single-tone field has no range to equalize; the honest answer is the
    // identity mapping, not a collapse to black.
    const result = equalizeLuminance(lumGrid([[0.5, 0.5], [0.5, 0.5]]))
    for (const row of result) for (const s of row) expect(s.luminance).toBe(0.5)
  })

  it('does not blacken a flat field when autoLevels is on', () => {
    const settings: RenderSettings = {
      ...DEFAULT_SETTINGS, contrast: 0, gamma: 1, brightness: 0, autoLevels: true,
    }
    const result = adjustSamples(lumGrid([[0.5, 0.5], [0.5, 0.5]]), settings)
    for (const row of result) for (const s of row) expect(s.luminance).toBeCloseTo(0.5, 6)
  })

  it('leaves the rgb channels untouched', () => {
    const source: Sample[][] = [[{ r: 10, g: 20, b: 30, a: 255, luminance: 0.2 }]]
    const result = equalizeLuminance(source)
    expect(result[0][0]).toMatchObject({ r: 10, g: 20, b: 30 })
  })
})

describe('sobelField', () => {
  it('reports zero gradient on borders', () => {
    const field = sobelField([[0, 0, 0], [0, 1, 0], [0, 0, 0]])
    expect(field[0][0].magnitude).toBe(0)
    expect(field[0][1].magnitude).toBe(0)
  })

  it('orients a horizontal gradient across the x axis', () => {
    // Brightness rises left to right: gradient points along +x, angle near 0.
    const values = Array.from({ length: 3 }, () => [0, 0.5, 1])
    const field = sobelField(values)
    expect(field[1][1].magnitude).toBeGreaterThan(0)
    expect(Math.abs(field[1][1].angle)).toBeCloseTo(0, 5)
  })

  it('orients a vertical gradient down the y axis', () => {
    // Brightness rises top to bottom: gradient points along +y, angle near pi/2.
    const values = [[0, 0, 0], [0.5, 0.5, 0.5], [1, 1, 1]]
    const field = sobelField(values)
    expect(field[1][1].magnitude).toBeGreaterThan(0)
    expect(field[1][1].angle).toBeCloseTo(Math.PI / 2, 5)
  })
})
