// Shareable settings codec: RenderSettings <-> compact base64url of a short-key
// JSON object, suitable for location.hash. No image data is ever encoded.
//
// Security posture: decode NEVER throws and NEVER trusts its input. Malformed
// transport (bad base64, non-JSON, non-object) yields null. A well-formed object
// with hostile field values is not rejected wholesale; instead every field is
// clamped to range, whitelisted against known enums, or dropped in favor of the
// default. customRamp is capped at 64 graphemes. The result is always a complete,
// valid RenderSettings built up from DEFAULT_SETTINGS.

import type { RenderSettings } from './engine'
import { DEFAULT_SETTINGS, graphemes, PALETTE_IDS } from './engine'

// Palette whitelist derived from the engine's concrete palette registry so the
// codec can never accept a palette id the color engine does not implement.
export const KNOWN_PALETTES: readonly string[] = PALETTE_IDS

// Enum whitelists mirror the engine's GlyphMode / DitherMode unions so shared
// links round-trip every setting; unknown values fall back to the default.
const MODES = ['ascii', 'contour', 'blocks', 'braille', 'halftone', 'emoji', 'custom', 'illusion']
const DITHERS = ['none', 'bayer', 'floyd', 'atkinson', 'jarvis', 'stucki', 'sierra', 'burkes', 'bluenoise']
const COLOR_MODES = ['mono', 'source', 'duotone', 'palette']
const MAPPINGS = ['density', 'structure']
const SUBCELLS = ['1x1', '2x2', '2x3']

const MAX_RAMP_GRAPHEMES = 64
const HEX_COLOR = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/

// Short-key map keeps the encoded hash small. Stable: do not renumber.
const KEYS: Record<keyof RenderSettings, string> = {
  mode: 'm',
  columns: 'c',
  brightness: 'b',
  contrast: 'k',
  gamma: 'g',
  saturation: 's',
  threshold: 't',
  edge: 'e',
  invert: 'i',
  dither: 'd',
  colorMode: 'o',
  customRamp: 'r',
  foreground: 'f',
  background: 'w',
  mapping: 'p',
  subcell: 'u',
  autoLevels: 'a',
  palette: 'l',
}

function encodeBase64(input: string): string {
  const bytes = new TextEncoder().encode(input)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  const b64 = typeof btoa === 'function'
    ? btoa(binary)
    : Buffer.from(binary, 'binary').toString('base64')
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodeBase64(input: string): string | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
    const binary = typeof atob === 'function'
      ? atob(padded)
      : Buffer.from(padded, 'base64').toString('binary')
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0))
    return new TextDecoder().decode(bytes)
  } catch {
    return null
  }
}

export function encodeSettings(settings: RenderSettings): string {
  const short: Record<string, unknown> = {}
  for (const field of Object.keys(KEYS) as (keyof RenderSettings)[]) {
    short[KEYS[field]] = settings[field]
  }
  return encodeBase64(JSON.stringify(short))
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  let num: number
  if (typeof value === 'number') num = value
  else if (typeof value === 'string' && value.trim() !== '') num = Number(value)
  else return fallback
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, num))
}

function whitelist<T extends string>(value: unknown, allowed: readonly string[], fallback: T): T {
  return typeof value === 'string' && allowed.includes(value) ? (value as T) : fallback
}

function coerceBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  if (value === 'true' || value === 1) return true
  if (value === 'false' || value === 0) return false
  return fallback
}

function validColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_COLOR.test(value) ? value : fallback
}

function sanitizeRamp(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback
  // Drop control characters, then cap at a fixed grapheme budget so a hostile
  // string cannot balloon the render grid or the DOM. Text is rendered as
  // textContent downstream, so this is a size guard, not an XSS boundary.
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, '')
  const glyphs = graphemes(cleaned)
  if (glyphs.length === 0) return fallback
  return glyphs.slice(0, MAX_RAMP_GRAPHEMES).join('')
}

export function decodeSettings(encoded: string | null | undefined): RenderSettings | null {
  if (typeof encoded !== 'string' || encoded.length === 0) return null
  const json = decodeBase64(encoded.trim())
  if (json === null) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null

  const raw = parsed as Record<string, unknown>
  const get = (field: keyof RenderSettings) => raw[KEYS[field]]
  const d = DEFAULT_SETTINGS

  return {
    mode: whitelist(get('mode'), MODES, d.mode),
    columns: Math.round(clampNumber(get('columns'), 8, 400, d.columns)),
    brightness: clampNumber(get('brightness'), -100, 100, d.brightness),
    contrast: clampNumber(get('contrast'), -100, 100, d.contrast),
    gamma: clampNumber(get('gamma'), 0.2, 4, d.gamma),
    saturation: clampNumber(get('saturation'), 0, 200, d.saturation),
    threshold: clampNumber(get('threshold'), 0, 1, d.threshold),
    edge: clampNumber(get('edge'), 0, 100, d.edge),
    invert: coerceBoolean(get('invert'), d.invert),
    dither: whitelist(get('dither'), DITHERS, d.dither),
    colorMode: whitelist(get('colorMode'), COLOR_MODES, d.colorMode),
    customRamp: sanitizeRamp(get('customRamp'), d.customRamp),
    foreground: validColor(get('foreground'), d.foreground),
    background: validColor(get('background'), d.background),
    mapping: whitelist(get('mapping'), MAPPINGS, d.mapping),
    subcell: whitelist(get('subcell'), SUBCELLS, d.subcell),
    autoLevels: coerceBoolean(get('autoLevels'), d.autoLevels),
    palette: whitelist(get('palette'), KNOWN_PALETTES as readonly string[], d.palette),
  }
}
