// Shareable settings codec: RenderSettings <-> compact base64url of a short-key
// JSON object, suitable for location.hash. No image data is ever encoded.
//
// Security posture: decode NEVER throws and NEVER trusts its input. Malformed
// transport (bad base64, non-JSON, non-object) yields null. A well-formed object
// with hostile field values is not rejected wholesale; the short keys are mapped
// back to field names and handed to sanitizeSettings, which clamps every numeric
// field, whitelists every enum, caps the custom ramp, and falls back to the
// defaults for anything invalid. The result is always a complete, valid
// RenderSettings - the exact same guarantee the store applies to stored settings.

import type { RenderSettings } from './engine'
import { PALETTE_IDS } from './engine'
import { sanitizeSettings } from './settings-guard'

// Palette whitelist derived from the engine's concrete palette registry. Kept
// exported for callers (and tests) that need the accepted palette id set.
export const KNOWN_PALETTES: readonly string[] = PALETTE_IDS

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
  aidaCount: 'n',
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

  // Map the short transport keys back onto full field names, then let the shared
  // guard clamp/whitelist every value. Transport shape is validated here; value
  // legality is validated there, so both layers have a single responsibility.
  const raw = parsed as Record<string, unknown>
  const full: Record<string, unknown> = {}
  for (const field of Object.keys(KEYS) as (keyof RenderSettings)[]) {
    full[field] = raw[KEYS[field]]
  }
  return sanitizeSettings(full)
}
