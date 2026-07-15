import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type RenderSettings } from '../types'
import { targetDimensions } from '../sampling'
import { renderHalftone } from './halftone'

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, mode: 'halftone', contrast: 0, ...overrides }
}

function solid(width: number, height: number, value: number): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = value
    data[i + 1] = value
    data[i + 2] = value
    data[i + 3] = 255
  }
  return { width, height, data } as ImageData
}

function render(value: number) {
  const image = solid(64, 64, value)
  const config = settings({ columns: 32 })
  const dims = targetDimensions(image.width, image.height, config)
  return renderHalftone(image, config, dims)
}

describe('renderHalftone', () => {
  it('is deterministic', () => {
    expect(render(120)).toEqual(render(120))
  })

  it('leaves a black field empty and fills a white field', () => {
    expect(render(0).rows.flat().every((cell) => cell.char === ' ')).toBe(true)
    expect(render(255).rows.flat().every((cell) => cell.char === '█')).toBe(true)
  })

  it('grows dot coverage monotonically with brightness', () => {
    const coverage = [0, 64, 128, 192, 255].map((value) =>
      render(value).rows.flat().filter((cell) => cell.char !== ' ').length,
    )
    for (let i = 1; i < coverage.length; i += 1) {
      expect(coverage[i]).toBeGreaterThanOrEqual(coverage[i - 1])
    }
    expect(coverage[coverage.length - 1]).toBeGreaterThan(coverage[0])
  })
})
