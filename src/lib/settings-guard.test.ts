import { describe, expect, it } from 'vitest'
import { EMOJI_COLUMN_MAX, COLUMN_MAX, SETTING_RANGES, maxColumnsForMode, sanitizeSettings } from './settings-guard'
import { DEFAULT_SETTINGS, GLYPH_MODES, PALETTE_IDS, type RenderSettings } from './engine'
import { LIVE_COLUMN_CAP } from './sources/camera'

describe('sanitizeSettings', () => {
  it('returns a full defaults object for non-object input, never throwing', () => {
    for (const bad of [null, undefined, 42, 'nope', [1, 2, 3], true]) {
      expect(() => sanitizeSettings(bad)).not.toThrow()
      expect(sanitizeSettings(bad)).toEqual(DEFAULT_SETTINGS)
    }
  })

  it('never throws on structurally hostile field values', () => {
    expect(() => sanitizeSettings({ mode: {}, columns: {}, customRamp: 123, palette: [] })).not.toThrow()
    const s = sanitizeSettings({ mode: {}, columns: {}, customRamp: 123, palette: [] })
    expect(s.mode).toBe(DEFAULT_SETTINGS.mode)
    expect(s.columns).toBe(DEFAULT_SETTINGS.columns)
  })

  it('whitelists an unknown mode back to the default and accepts every real mode', () => {
    expect(sanitizeSettings({ mode: 'rootkit' }).mode).toBe(DEFAULT_SETTINGS.mode)
    expect(sanitizeSettings({ mode: 'nope' }).mode).toBe(DEFAULT_SETTINGS.mode)
    for (const mode of GLYPH_MODES) expect(sanitizeSettings({ mode }).mode).toBe(mode)
  })

  it('clamps columns into [8, 160] for non-emoji modes', () => {
    expect(sanitizeSettings({ mode: 'ascii', columns: 99999 }).columns).toBe(COLUMN_MAX)
    expect(sanitizeSettings({ mode: 'ascii', columns: -5 }).columns).toBe(8)
    expect(sanitizeSettings({ mode: 'ascii', columns: 72 }).columns).toBe(72)
  })

  it('caps emoji columns at the emoji ceiling', () => {
    expect(sanitizeSettings({ mode: 'emoji', columns: 160 }).columns).toBe(EMOJI_COLUMN_MAX)
    expect(sanitizeSettings({ mode: 'emoji', columns: 40 }).columns).toBe(40)
  })

  it('caps columns to the live cap on a live source', () => {
    expect(sanitizeSettings({ mode: 'ascii', columns: 160 }, 'live').columns).toBe(LIVE_COLUMN_CAP)
    // still/animation get the full ceiling.
    expect(sanitizeSettings({ mode: 'ascii', columns: 160 }, 'still').columns).toBe(COLUMN_MAX)
  })

  it('clamps every numeric field to its legal range', () => {
    const s = sanitizeSettings({ brightness: 1e9, contrast: -1e9, gamma: 1e9, saturation: -1, threshold: 9, edge: 9999 })
    expect(s.brightness).toBe(SETTING_RANGES.brightness.max)
    expect(s.contrast).toBe(SETTING_RANGES.contrast.min)
    expect(s.gamma).toBe(SETTING_RANGES.gamma.max)
    expect(s.saturation).toBe(SETTING_RANGES.saturation.min)
    expect(s.threshold).toBe(1)
    expect(s.edge).toBe(100)
  })

  // A crafted share link or poisoned session could carry a legal-looking tone
  // value that sits outside the slider's own range; if sanitize did not narrow to
  // the slider bounds the thumb would pin while the readout showed a wider number.
  // SETTING_RANGES is the one source both the sliders and this clamp derive from.
  it('clamps the tone fields to the shared slider bounds (SETTING_RANGES)', () => {
    const high = sanitizeSettings({ brightness: 1e9, contrast: 1e9, gamma: 1e9, saturation: 1e9 })
    expect(high.brightness).toBe(SETTING_RANGES.brightness.max)
    expect(high.contrast).toBe(SETTING_RANGES.contrast.max)
    expect(high.gamma).toBe(SETTING_RANGES.gamma.max)
    expect(high.saturation).toBe(SETTING_RANGES.saturation.max)
    const low = sanitizeSettings({ brightness: -1e9, contrast: -1e9, gamma: -1e9, saturation: -1e9 })
    expect(low.brightness).toBe(SETTING_RANGES.brightness.min)
    expect(low.contrast).toBe(SETTING_RANGES.contrast.min)
    expect(low.gamma).toBe(SETTING_RANGES.gamma.min)
    expect(low.saturation).toBe(SETTING_RANGES.saturation.min)
    // The exact PRESSURE repro: gamma:0.25 is legal per the old wider clamp but
    // below the slider floor; it must now land on the slider min, not pin the thumb.
    expect(sanitizeSettings({ gamma: 0.25, contrast: 95, brightness: 75 })).toMatchObject({
      gamma: SETTING_RANGES.gamma.min,
      contrast: SETTING_RANGES.contrast.max,
      brightness: SETTING_RANGES.brightness.max,
    })
  })

  it('rejects NaN / Infinity / non-numeric back to the defaults', () => {
    const s = sanitizeSettings({ columns: 'not-a-number', gamma: null, brightness: Infinity })
    expect(s.columns).toBe(DEFAULT_SETTINGS.columns)
    expect(s.gamma).toBe(DEFAULT_SETTINGS.gamma)
    expect(s.brightness).toBe(DEFAULT_SETTINGS.brightness)
  })

  it('caps a hostile customRamp at 64 graphemes and strips control chars', () => {
    const ramp = 'x'.repeat(500)
    expect([...sanitizeSettings({ customRamp: ramp }).customRamp].length).toBeLessThanOrEqual(64)
    // Control characters (built from char codes, not literals) are dropped.
    const withControls = 'a' + String.fromCharCode(0) + 'b' + String.fromCharCode(0x1f) + 'c' + String.fromCharCode(0x7f) + 'd'
    expect(sanitizeSettings({ customRamp: withControls }).customRamp).toBe('abcd')
  })

  it('falls back to the default ramp when sanitization empties it', () => {
    const allControls = String.fromCharCode(0) + String.fromCharCode(1) + String.fromCharCode(2)
    expect(sanitizeSettings({ customRamp: allControls }).customRamp).toBe(DEFAULT_SETTINGS.customRamp)
  })

  it('falls back on an unknown palette and invalid colors, accepts valid ones', () => {
    const bad = sanitizeSettings({ palette: 'nope', foreground: 'red', background: 'javascript:alert(1)' })
    expect(bad.palette).toBe(DEFAULT_SETTINGS.palette)
    expect(bad.foreground).toBe(DEFAULT_SETTINGS.foreground)
    expect(bad.background).toBe(DEFAULT_SETTINGS.background)
    const good = sanitizeSettings({ palette: PALETTE_IDS[0], foreground: '#fff', background: '#010203' })
    expect(good.palette).toBe(PALETTE_IDS[0])
    expect(good.foreground).toBe('#fff')
    expect(good.background).toBe('#010203')
  })

  it('whitelists dither, colorMode, mapping and subcell', () => {
    const s = sanitizeSettings({ dither: 'evil', colorMode: 'xxx', mapping: 'yyy', subcell: 'zzz' })
    expect(s.dither).toBe(DEFAULT_SETTINGS.dither)
    expect(s.colorMode).toBe(DEFAULT_SETTINGS.colorMode)
    expect(s.mapping).toBe(DEFAULT_SETTINGS.mapping)
    expect(s.subcell).toBe(DEFAULT_SETTINGS.subcell)
  })

  it('coerces loose booleans', () => {
    const s = sanitizeSettings({ invert: 'true', autoLevels: 1 })
    expect(s.invert).toBe(true)
    expect(s.autoLevels).toBe(true)
  })

  it('round-trips a fully valid settings object unchanged', () => {
    const valid: RenderSettings = { ...DEFAULT_SETTINGS, mode: 'blocks', columns: 140, contrast: 33, palette: PALETTE_IDS[0] }
    expect(sanitizeSettings(valid)).toEqual(valid)
  })

  it('accepts the four allowed aida counts and rejects anything else to 14', () => {
    for (const count of [11, 14, 16, 18]) {
      expect(sanitizeSettings({ aidaCount: count }).aidaCount).toBe(count)
      expect(sanitizeSettings({ aidaCount: String(count) }).aidaCount).toBe(count)
    }
    for (const bad of [13, 0, -1, 20, 14.5, 'aida', null, {}, NaN, Infinity]) {
      expect(sanitizeSettings({ aidaCount: bad }).aidaCount).toBe(DEFAULT_SETTINGS.aidaCount)
    }
    // absent field defaults to 14
    expect(sanitizeSettings({}).aidaCount).toBe(14)
  })

  it('clamps craft and pixels columns to their per-mode ceilings', () => {
    expect(sanitizeSettings({ mode: 'lego', columns: 999 }).columns).toBe(96)
    expect(sanitizeSettings({ mode: 'mc', columns: 999 }).columns).toBe(96)
    expect(sanitizeSettings({ mode: 'perler', columns: 999 }).columns).toBe(116)
    expect(sanitizeSettings({ mode: 'knit', columns: 999 }).columns).toBe(120)
    expect(sanitizeSettings({ mode: 'stitch', columns: 999 }).columns).toBe(160)
    expect(sanitizeSettings({ mode: 'pixels', columns: 999 }).columns).toBe(160)
  })
})

describe('maxColumnsForMode', () => {
  it('caps emoji lower than other modes', () => {
    expect(maxColumnsForMode('emoji')).toBe(EMOJI_COLUMN_MAX)
    expect(maxColumnsForMode('ascii')).toBe(COLUMN_MAX)
  })

  it('caps live sources at the live cap, with the tighter emoji cap still winning', () => {
    expect(maxColumnsForMode('ascii', 'live')).toBe(LIVE_COLUMN_CAP)
    expect(maxColumnsForMode('emoji', 'live')).toBe(EMOJI_COLUMN_MAX)
  })

  it('uses the full ceiling for still and animation sources', () => {
    expect(maxColumnsForMode('ascii', 'still')).toBe(COLUMN_MAX)
    expect(maxColumnsForMode('ascii', 'animation')).toBe(COLUMN_MAX)
    expect(maxColumnsForMode('ascii', null)).toBe(COLUMN_MAX)
  })
})
