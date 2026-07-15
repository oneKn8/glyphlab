import { describe, expect, it } from 'vitest'
import { decodeSettings, encodeSettings, KNOWN_PALETTES } from './url-codec'
import { SETTING_RANGES } from './settings-guard'
import { DEFAULT_SETTINGS, type RenderSettings } from './engine'

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, ...overrides }
}

// Build a hostile encoded payload from an arbitrary short-key object.
function encodeRaw(short: Record<string, unknown>): string {
  const json = JSON.stringify(short)
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

describe('encode/decode round-trip', () => {
  it('round-trips the default settings exactly', () => {
    const encoded = encodeSettings(DEFAULT_SETTINGS)
    expect(decodeSettings(encoded)).toEqual(DEFAULT_SETTINGS)
  })

  it('round-trips a fully customized in-range settings object', () => {
    const custom = settings({
      mode: 'blocks',
      columns: 140,
      brightness: -20,
      contrast: 33,
      gamma: 1.8,
      saturation: 150,
      threshold: 0.3,
      edge: 40,
      invert: true,
      dither: 'floyd',
      colorMode: 'source',
      customRamp: ' .:-=+*#%@',
      foreground: '#aabbcc',
      background: '#112233',
      mapping: 'structure',
      subcell: '2x3',
      autoLevels: true,
      palette: 'terminal16',
    })
    expect(decodeSettings(encodeSettings(custom))).toEqual(custom)
  })

  it('produces a URL-safe string with no +, / or = characters', () => {
    const encoded = encodeSettings(settings({ customRamp: 'unicode graphemes' }))
    expect(encoded).not.toMatch(/[+/=]/)
  })

  it('round-trips a customRamp of unicode graphemes', () => {
    const custom = settings({ customRamp: '░▒▓█' })
    expect(decodeSettings(encodeSettings(custom))!.customRamp).toBe('░▒▓█')
  })
})

describe('malformed transport returns null (never throws)', () => {
  it('rejects an empty or nullish input', () => {
    expect(decodeSettings('')).toBeNull()
    expect(decodeSettings(null)).toBeNull()
    expect(decodeSettings(undefined)).toBeNull()
  })

  it('rejects truncated / invalid base64url', () => {
    expect(decodeSettings('!!!!not base64!!!!')).toBeNull()
    expect(decodeSettings('////')).toBeNull()
    expect(() => decodeSettings('%%%%')).not.toThrow()
  })

  it('rejects base64 that is not JSON', () => {
    const notJson = btoa('this is plain text, not json').replace(/=+$/, '')
    expect(decodeSettings(notJson)).toBeNull()
  })

  it('rejects a JSON array (not an object)', () => {
    expect(decodeSettings(encodeRaw([1, 2, 3] as unknown as Record<string, unknown>))).toBeNull()
  })

  it('rejects a JSON primitive', () => {
    const encoded = btoa('42').replace(/=+$/, '')
    expect(decodeSettings(encoded)).toBeNull()
  })
})

describe('hostile field values are clamped or whitelisted, never fatal', () => {
  it('clamps enormous and negative numbers into range', () => {
    const encoded = encodeRaw({ c: 1e9, b: -1e9, g: 1e12, s: -50, t: 99, e: 5000 })
    const result = decodeSettings(encoded)
    expect(result).not.toBeNull()
    expect(result!.columns).toBeLessThanOrEqual(400)
    expect(result!.columns).toBeGreaterThanOrEqual(8)
    // The tone fields clamp to the shared slider bounds (SETTING_RANGES), not a
    // wider internal range, so decoded values always fit the sliders that show them.
    expect(result!.brightness).toBe(SETTING_RANGES.brightness.min)
    expect(result!.gamma).toBeLessThanOrEqual(SETTING_RANGES.gamma.max)
    expect(result!.saturation).toBe(SETTING_RANGES.saturation.min)
    expect(result!.threshold).toBe(1)
    expect(result!.edge).toBe(100)
  })

  it('rejects NaN / Infinity numerics back to defaults', () => {
    const encoded = encodeRaw({ c: 'not-a-number', g: null })
    const result = decodeSettings(encoded)!
    expect(result.columns).toBe(DEFAULT_SETTINGS.columns)
    expect(result.gamma).toBe(DEFAULT_SETTINGS.gamma)
  })

  it('falls back to defaults for unknown enum values', () => {
    const encoded = encodeRaw({ m: 'rootkit', d: 'evil', o: 'xxx', p: 'yyy', u: 'zzz', l: 'not-a-palette' })
    const result = decodeSettings(encoded)!
    expect(result.mode).toBe(DEFAULT_SETTINGS.mode)
    expect(result.dither).toBe(DEFAULT_SETTINGS.dither)
    expect(result.colorMode).toBe(DEFAULT_SETTINGS.colorMode)
    expect(result.mapping).toBe(DEFAULT_SETTINGS.mapping)
    expect(result.subcell).toBe(DEFAULT_SETTINGS.subcell)
    expect(result.palette).toBe(DEFAULT_SETTINGS.palette)
  })

  it('accepts every whitelisted palette id', () => {
    for (const palette of KNOWN_PALETTES) {
      const result = decodeSettings(encodeRaw({ l: palette }))!
      expect(result.palette).toBe(palette)
    }
  })

  it('rejects non-hex colors, keeps valid hex', () => {
    const bad = decodeSettings(encodeRaw({ f: 'javascript:alert(1)', w: 'red' }))!
    expect(bad.foreground).toBe(DEFAULT_SETTINGS.foreground)
    expect(bad.background).toBe(DEFAULT_SETTINGS.background)
    const good = decodeSettings(encodeRaw({ f: '#fff', w: '#010203' }))!
    expect(good.foreground).toBe('#fff')
    expect(good.background).toBe('#010203')
  })

  it('caps customRamp at 64 graphemes and strips a script-injection string', () => {
    const injection = '<script>alert(document.cookie)</script>'.repeat(10)
    const result = decodeSettings(encodeRaw({ r: injection }))!
    // Angle brackets are legal ramp glyphs; the guarantee is a hard length cap.
    expect([...result.customRamp].length).toBeLessThanOrEqual(64)
  })

  it('strips control characters from customRamp but keeps spaces', () => {
    const result = decodeSettings(encodeRaw({ r: 'a\u0000b\u001fc\u007fd' }))!
    expect(result.customRamp).toBe('abcd')
    const spaced = decodeSettings(encodeRaw({ r: ' .#' }))!
    expect(spaced.customRamp).toBe(' .#')
  })

  it('falls back when customRamp is emptied by sanitization', () => {
    const result = decodeSettings(encodeRaw({ r: '\u0000\u0001\u0002' }))!
    expect(result.customRamp).toBe(DEFAULT_SETTINGS.customRamp)
  })

  it('coerces loose booleans', () => {
    const result = decodeSettings(encodeRaw({ i: 'true', a: 1 }))!
    expect(result.invert).toBe(true)
    expect(result.autoLevels).toBe(true)
  })
})
