import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Dimensions, type RenderSettings } from '../types'
import {
  quadrantChar,
  renderQuadrant,
  renderSextant,
  renderSubcellMode,
  sextantChar,
} from './subcell'

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, mode: 'blocks', contrast: 0, threshold: 0.5, ...overrides }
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

const dims: Dimensions = { columns: 4, rows: 4 }

describe('quadrantChar bit patterns', () => {
  it('maps the empty and full patterns', () => {
    expect(quadrantChar(0b0000)).toBe(' ')
    expect(quadrantChar(0b1111)).toBe('█')
  })

  it('maps single-corner patterns (bit0=TL bit1=TR bit2=BL bit3=BR)', () => {
    expect(quadrantChar(0b0001)).toBe('▘') // top-left
    expect(quadrantChar(0b0010)).toBe('▝') // top-right
    expect(quadrantChar(0b0100)).toBe('▖') // bottom-left
    expect(quadrantChar(0b1000)).toBe('▗') // bottom-right
  })

  it('maps the half-block patterns', () => {
    expect(quadrantChar(0b0011)).toBe('▀') // upper half
    expect(quadrantChar(0b1100)).toBe('▄') // lower half
    expect(quadrantChar(0b0101)).toBe('▌') // left half
    expect(quadrantChar(0b1010)).toBe('▐') // right half
  })
})

describe('sextantChar bit patterns', () => {
  it('maps the four legacy-covered patterns', () => {
    expect(sextantChar(0)).toBe(' ')
    expect(sextantChar(63)).toBe('█')
    expect(sextantChar(21)).toBe('▌') // left column
    expect(sextantChar(42)).toBe('▐') // right column
  })

  it('maps the block endpoints to the correct codepoints', () => {
    expect(sextantChar(1).codePointAt(0)).toBe(0x1fb00)
    expect(sextantChar(62).codePointAt(0)).toBe(0x1fb3b)
  })

  it('accounts for the two skipped offsets', () => {
    expect(sextantChar(20).codePointAt(0)).toBe(0x1fb13) // just before the left-column skip
    expect(sextantChar(22).codePointAt(0)).toBe(0x1fb14) // just after it
    expect(sextantChar(41).codePointAt(0)).toBe(0x1fb27) // just before the right-column skip
    expect(sextantChar(43).codePointAt(0)).toBe(0x1fb28) // just after it
  })
})

describe('renderQuadrant', () => {
  it('fills a white field with full blocks', () => {
    const rows = renderQuadrant(solid(16, 16, 255), settings({ subcell: '2x2' }), dims).rows
    expect(rows.flat().every((cell) => cell.char === '█')).toBe(true)
  })

  it('empties a black field to spaces', () => {
    const rows = renderQuadrant(solid(16, 16, 0), settings({ subcell: '2x2' }), dims).rows
    expect(rows.flat().every((cell) => cell.char === ' ')).toBe(true)
  })
})

describe('renderSextant and dispatch', () => {
  it('fills a white field with full blocks', () => {
    const rows = renderSextant(solid(24, 24, 255), settings({ subcell: '2x3' }), dims).rows
    expect(rows.flat().every((cell) => cell.char === '█')).toBe(true)
  })

  it('routes 2x3 to the sextant renderer', () => {
    const artwork = renderSubcellMode(solid(24, 24, 0), settings({ subcell: '2x3' }), dims)
    expect(artwork.rowCount).toBe(4)
    expect(artwork.columns).toBe(4)
    expect(artwork.rows.flat().every((cell) => cell.char === ' ')).toBe(true)
  })
})
