import { describe, expect, it } from 'vitest'
import {
  CRAFT_IDS,
  CRAFT_PALETTES,
  DEFAULT_SETTINGS,
  GLYPH_MODES,
  renderGlyphs,
  type CraftId,
  type GlyphArtwork,
  type RenderSettings,
} from './glyph-engine'
import { artworkToAnsi, artworkToHtml, artworkToSvg } from './exporters'
import { computeFidelity } from './fidelity'
import { columnsForMessageTarget, estimateMessageFit, toMessageSafeText } from './message-safe'
import { decodeSettings, encodeSettings } from './url-codec'
import { buildPatternChart } from './exporters-craft'

// A smooth colour+luminance gradient: red rises with x, green with y, blue with
// their sum. Every renderer (density ramp, palette quantizer, half-block) has
// real structure to bite on, so no two modes collapse to the same grid.
function gradient(size = 64): ImageData {
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4
      data[i] = Math.round((x / (size - 1)) * 255)
      data[i + 1] = Math.round((y / (size - 1)) * 255)
      data[i + 2] = Math.round(((x + y) / (2 * (size - 1))) * 255)
      data[i + 3] = 255
    }
  }
  return { width: size, height: size, data } as ImageData
}

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  // colorMode 'source' so craft/pixels quantizers and density colouring all
  // engage; a fixed column count isolates dispatch differences from tuning.
  return { ...DEFAULT_SETTINGS, colorMode: 'source', columns: 24, ...overrides }
}

// Full-grid fingerprint (glyph + colour + background per cell). Two modes can
// share a glyph vocabulary (all crafts emit the full block) yet must still
// differ once colour is included, or a dispatch bug has aliased them.
function signature(artwork: GlyphArtwork): string {
  return artwork.rows
    .map((row) => row.map((cell) => `${cell.char}|${cell.color}|${cell.background ?? ''}`).join(','))
    .join(';')
}

const IMAGE = gradient()

describe('renderGlyphs dispatch across all 14 modes', () => {
  it('renders a well-formed artwork for every registered mode', () => {
    for (const mode of GLYPH_MODES) {
      const artwork = renderGlyphs(IMAGE, settings({ mode }))
      expect(artwork.rowCount, mode).toBeGreaterThan(0)
      expect(artwork.columns, mode).toBeGreaterThan(0)
      expect(artwork.rows.length, mode).toBe(artwork.rowCount)
      for (const row of artwork.rows) {
        expect(row.length).toBe(artwork.columns)
        for (const cell of row) {
          expect(typeof cell.char).toBe('string')
          expect(cell.char.length).toBeGreaterThan(0)
          expect(typeof cell.color).toBe('string')
          expect(Number.isFinite(cell.luminance)).toBe(true)
        }
      }
    }
  })

  it('produces a distinct artwork for each of the 14 modes', () => {
    const signatures = GLYPH_MODES.map((mode) => signature(renderGlyphs(IMAGE, settings({ mode }))))
    expect(new Set(signatures).size).toBe(GLYPH_MODES.length)
  })

  it('attaches a craft report only to craft modes', () => {
    for (const mode of GLYPH_MODES) {
      const artwork = renderGlyphs(IMAGE, settings({ mode }))
      const isCraft = (CRAFT_IDS as readonly string[]).includes(mode)
      expect(Boolean(artwork.craft), mode).toBe(isCraft)
    }
  })
})

describe('craft renders quantize to the physical palette', () => {
  for (const craft of CRAFT_IDS) {
    it(`${craft}: every cell colour is a palette member and BOM sums to the grid`, () => {
      const artwork = renderGlyphs(IMAGE, settings({ mode: craft, columns: 32 }))
      const report = artwork.craft
      expect(report).toBeDefined()
      if (!report) return

      const members = new Set(CRAFT_PALETTES[craft as CraftId].colors.map((c) => c.hex))
      for (const row of artwork.rows) {
        for (const cell of row) {
          expect(cell.background).toBeUndefined()
          expect(members.has(cell.color), `${craft} ${cell.color}`).toBe(true)
        }
      }

      // Every counted code is a real palette code, counts are positive and sorted
      // descending, and the bill of materials sums to exactly columns * rows.
      const paletteCodes = new Set(CRAFT_PALETTES[craft as CraftId].colors.map((c) => c.code))
      let total = 0
      let previous = Infinity
      for (const entry of report.counts) {
        expect(paletteCodes.has(entry.code)).toBe(true)
        expect(entry.count).toBeGreaterThan(0)
        expect(entry.count).toBeLessThanOrEqual(previous)
        previous = entry.count
        total += entry.count
      }
      expect(total).toBe(report.totalCells)
      expect(report.totalCells).toBe(report.columns * report.rows)
      expect(report.columns).toBe(artwork.columns)
      expect(report.rows).toBe(artwork.rowCount)
    })
  }
})

describe('craft and pixels artwork survive the shared exporters', () => {
  const profiles = ['truecolor', '256', '16', 'mono'] as const

  for (const craft of CRAFT_IDS) {
    it(`${craft} artwork exports through ANSI, HTML and SVG without throwing`, () => {
      const artwork = renderGlyphs(IMAGE, settings({ mode: craft }))
      for (const profile of profiles) {
        expect(() => artworkToAnsi(artwork, profile)).not.toThrow()
      }
      expect(() => artworkToHtml(artwork, DEFAULT_SETTINGS.background)).not.toThrow()
      expect(() => artworkToSvg(artwork, DEFAULT_SETTINGS.background)).not.toThrow()
      // The pattern chart is craft-only and must accept the attached report.
      expect(() => buildPatternChart(artwork, { format: 'html' })).not.toThrow()
      expect(() => buildPatternChart(artwork, { format: 'svg' })).not.toThrow()
    })
  }

  it('pixels ANSI export emits truecolor 48;2 background sequences', () => {
    const artwork = renderGlyphs(IMAGE, settings({ mode: 'pixels' }))
    const ansi = artworkToAnsi(artwork, 'truecolor')
    expect(ansi).toMatch(/\[48;2;\d+;\d+;\d+m/)
  })
})

describe('fidelity and message-safe tolerate craft artwork', () => {
  for (const craft of CRAFT_IDS) {
    it(`${craft} flows through fidelity and message helpers without throwing`, () => {
      const config = settings({ mode: craft })
      const artwork = renderGlyphs(IMAGE, config)

      const fidelity = computeFidelity(artwork, IMAGE, config)
      expect(fidelity.score).toBeGreaterThanOrEqual(0)
      expect(fidelity.score).toBeLessThanOrEqual(100)
      expect(fidelity.cells).toBe(artwork.columns * artwork.rowCount)

      expect(() => toMessageSafeText(artwork.text, craft)).not.toThrow()
      expect(() => estimateMessageFit(artwork, craft, 'iphone-standard')).not.toThrow()
      expect(() => columnsForMessageTarget(craft, 'iphone-standard')).not.toThrow()
    })
  }
})

describe('share-link codec carries the new modes and aida count', () => {
  it('round-trips a craft mode through encode/decode', () => {
    const decoded = decodeSettings(encodeSettings(settings({ mode: 'lego' })))
    expect(decoded?.mode).toBe('lego')
  })

  it('preserves a legal aida count and clamps an illegal one to the default', () => {
    const legal = decodeSettings(encodeSettings(settings({ mode: 'stitch', aidaCount: 18 })))
    expect(legal?.aidaCount).toBe(18)

    const illegal = decodeSettings(encodeSettings(settings({ mode: 'stitch', aidaCount: 15 })))
    expect(illegal?.aidaCount).toBe(DEFAULT_SETTINGS.aidaCount)
  })
})
