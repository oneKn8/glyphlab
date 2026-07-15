import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type RenderSettings, type Sample } from './types'
import {
  ANSI_16,
  cellColor,
  colorFromContext,
  createColorContext,
  GAMEBOY,
  nearestInPalette,
  nearestXterm256,
  PALETTES,
  rgbToOkLab,
  XTERM_256,
  xterm256ToRgb,
} from './color'

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, ...overrides }
}

function sample(r: number, g: number, b: number): Sample {
  return { r, g, b, a: 255, luminance: 0.5 }
}

describe('rgbToOkLab', () => {
  it('maps white to L~1 with no chroma', () => {
    const lab = rgbToOkLab(255, 255, 255)
    expect(lab.L).toBeCloseTo(1, 2)
    expect(lab.a).toBeCloseTo(0, 2)
    expect(lab.b).toBeCloseTo(0, 2)
  })

  it('maps black to the origin', () => {
    const lab = rgbToOkLab(0, 0, 0)
    expect(lab.L).toBeCloseTo(0, 4)
    expect(lab.a).toBeCloseTo(0, 4)
    expect(lab.b).toBeCloseTo(0, 4)
  })

  it('matches the published OKLab value for pure red', () => {
    const lab = rgbToOkLab(255, 0, 0)
    expect(lab.L).toBeCloseTo(0.6279, 2)
    expect(lab.a).toBeCloseTo(0.2249, 2)
    expect(lab.b).toBeCloseTo(0.1258, 2)
  })
})

describe('xterm 256', () => {
  it('places black at the cube corner index 16', () => {
    expect(nearestXterm256({ r: 0, g: 0, b: 0 })).toBe(16)
    expect(xterm256ToRgb(16)).toEqual({ r: 0, g: 0, b: 0 })
  })

  it('places white at the cube corner index 231', () => {
    expect(nearestXterm256({ r: 255, g: 255, b: 255 })).toBe(231)
    expect(xterm256ToRgb(231)).toEqual({ r: 255, g: 255, b: 255 })
  })

  it('maps mid gray to gray-ramp index 244', () => {
    expect(nearestXterm256({ r: 128, g: 128, b: 128 })).toBe(244)
    expect(xterm256ToRgb(244)).toEqual({ r: 128, g: 128, b: 128 })
  })

  it('computes cube colors with the exact 6-step intensities', () => {
    // index 196 = 16 + 36*5 + 6*0 + 0 -> pure cube red (255,0,0)
    expect(xterm256ToRgb(196)).toEqual({ r: 255, g: 0, b: 0 })
  })

  it('has 256 palette entries', () => {
    expect(XTERM_256.length).toBe(256)
  })
})

describe('palettes', () => {
  it('exposes the ANSI 16-color palette', () => {
    expect(ANSI_16.length).toBe(16)
    expect(ANSI_16[0]).toMatchObject({ r: 0, g: 0, b: 0 })
    expect(ANSI_16[15]).toMatchObject({ r: 255, g: 255, b: 255 })
  })

  it('registers terminal, xterm and curated art palettes', () => {
    expect(Object.keys(PALETTES).sort()).toEqual(['cga16', 'gameboy', 'popart', 'terminal16', 'xterm256'])
  })

  it('snaps by OKLab distance to the nearest gameboy tone', () => {
    expect(nearestInPalette({ r: 5, g: 10, b: 5 }, GAMEBOY)).toMatchObject({ r: 15, g: 56, b: 15 })
    expect(nearestInPalette({ r: 240, g: 250, b: 40 }, GAMEBOY)).toMatchObject({ r: 155, g: 188, b: 15 })
  })
})

describe('cellColor', () => {
  it('quantizes to the selected palette in palette mode', () => {
    const color = cellColor(sample(240, 250, 40), settings({ colorMode: 'palette', palette: 'gameboy' }))
    expect(color).toBe('rgb(155 188 15)')
  })

  it('falls back to xterm256 for an unknown palette id', () => {
    const color = cellColor(sample(0, 0, 0), settings({ colorMode: 'palette', palette: 'does-not-exist' }))
    expect(color).toBe('rgb(0 0 0)')
  })
})

describe('color context', () => {
  // The per-render context must be a pure factoring of cellColor: for every mode
  // and sample, colorFromContext(sample, createColorContext(s)) === cellColor(sample, s).
  const samples = [sample(240, 250, 40), sample(0, 0, 0), sample(120, 60, 200), sample(255, 255, 255)]
  const configs: Array<Partial<RenderSettings>> = [
    { colorMode: 'mono', foreground: '#abcdef' },
    { colorMode: 'source' },
    { colorMode: 'duotone', foreground: '#f4f4f5', background: '#0c0d0d' },
    { colorMode: 'palette', palette: 'gameboy' },
    { colorMode: 'palette', palette: 'xterm256' },
  ]

  it('matches cellColor for every mode and sample', () => {
    for (const overrides of configs) {
      const config = settings(overrides)
      const context = createColorContext(config)
      for (const s of samples) {
        expect(colorFromContext(s, context)).toBe(cellColor(s, config))
      }
    }
  })
})
