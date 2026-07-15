import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type RenderSettings } from '../types'
import { targetDimensions } from '../sampling'
import { renderEmoji } from './emoji'

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, mode: 'emoji', contrast: 0, saturation: 100, ...overrides }
}

function solidRgb(width: number, height: number, r: number, g: number, b: number): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r
    data[i + 1] = g
    data[i + 2] = b
    data[i + 3] = 255
  }
  return { width, height, data } as ImageData
}

function firstChar(image: ImageData) {
  const config = settings({ columns: 8 })
  const dims = targetDimensions(image.width, image.height, config)
  return renderEmoji(image, config, dims).rows[0][0].char
}

describe('renderEmoji OKLab matching', () => {
  it('snaps near-black to the dark emoji', () => {
    expect(firstChar(solidRgb(16, 16, 10, 10, 12))).toBe('⚫')
  })

  it('snaps near-white to the white tile', () => {
    expect(firstChar(solidRgb(16, 16, 244, 244, 245))).toBe('⬜')
  })

  it('snaps saturated red to the red tile', () => {
    expect(firstChar(solidRgb(16, 16, 230, 30, 30))).toBe('🟥')
  })

  it('is deterministic', () => {
    const a = firstChar(solidRgb(16, 16, 40, 120, 200))
    const b = firstChar(solidRgb(16, 16, 40, 120, 200))
    expect(a).toBe(b)
  })
})
