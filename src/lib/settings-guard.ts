// Central settings validation boundary. Every settings object that enters the
// app from an untrusted or persisted source - share links, saved presets,
// per-mode memory, session autosave - passes through sanitizeSettings before it
// can reach the renderer. It clamps every numeric field to its legal range,
// whitelists every enum against the engine's runtime const arrays, caps the
// custom ramp, validates the palette id, and falls back to DEFAULT_SETTINGS for
// any field it cannot trust. It NEVER throws: a fully hostile input yields the
// defaults, which keeps a poisoned localStorage entry from ever reaching a
// renderer lookup (RENDERERS[mode]) or blowing up the render grid.

import {
  COLOR_MODES,
  DEFAULT_SETTINGS,
  DITHER_MODES,
  GLYPH_MODES,
  graphemes,
  MAPPING_MODES,
  PALETTE_IDS,
  SUBCELL_MODES,
  type GlyphMode,
  type RenderSettings,
} from './engine'
import { LIVE_COLUMN_CAP } from './sources/camera'

// Column caps. The default slider tops out at 160; emoji tiles are heavier so
// they cap lower; a live camera caps lower still to hold a per-frame budget.
// These MUST match the TreatmentPanel slider max so the clamp and the UI agree.
export const COLUMN_MIN = 8
export const COLUMN_MAX = 160
export const EMOJI_COLUMN_MAX = 52

// Tone control ranges. These are the single source of truth for the four tone
// sliders (Contrast, Exposure, Gamma, Saturation): the TreatmentPanel derives
// every slider's min/max from here AND sanitizeSettings clamps to the same
// bounds, so a persisted or shared value can never land outside what the thumb
// can display. The slider envelope is canonical - sanitize narrows to it - which
// keeps the thumb and the numeric readout in agreement on every crafted input.
export const SETTING_RANGES = {
  contrast: { min: -50, max: 80 },
  brightness: { min: -50, max: 50 },
  gamma: { min: 0.4, max: 2.2 },
  saturation: { min: 0, max: 160 },
} as const

export type SourceKind = 'still' | 'animation' | 'live'

// Per-mode column ceilings. Heavier per-cell work (emoji tiles, craft canvas
// painters, per-piece bills of materials) caps lower than plain text so a render
// stays interactive; modes absent here use the default COLUMN_MAX.
const MODE_COLUMN_CAP: Partial<Record<GlyphMode, number>> = {
  emoji: EMOJI_COLUMN_MAX,
  lego: 96,
  mc: 96,
  knit: 120,
  perler: 116,
  stitch: 160,
  pixels: 160,
}

// The effective column ceiling for a mode on a given source. The mode cap and the
// live cap are independent constraints; the tighter of the two wins so no
// combination slips past (emoji-on-camera stays at the emoji cap, already below
// the live cap).
export function maxColumnsForMode(mode: GlyphMode, sourceKind?: SourceKind | null): number {
  const modeCap = MODE_COLUMN_CAP[mode] ?? COLUMN_MAX
  const sourceCap = sourceKind === 'live' ? LIVE_COLUMN_CAP : COLUMN_MAX
  return Math.min(modeCap, sourceCap)
}

const MAX_RAMP_GRAPHEMES = 64
const HEX_COLOR = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/
// The only cross-stitch fabric counts the stitch renderer supports.
const AIDA_COUNTS = [11, 14, 16, 18]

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

function sanitizeAidaCount(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
  return AIDA_COUNTS.includes(num) ? num : fallback
}

function sanitizeRamp(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback
  // Drop control code points (below U+0020, plus U+007F DEL), then cap at a
  // fixed grapheme budget so a hostile string cannot balloon the render grid or
  // the DOM. Iterating by code point keeps multi-unit graphemes intact. Text is
  // rendered as textContent downstream, so this is a size guard, not an XSS one.
  let cleaned = ''
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0
    if (code >= 0x20 && code !== 0x7f) cleaned += ch
  }
  const glyphs = graphemes(cleaned)
  if (glyphs.length === 0) return fallback
  return glyphs.slice(0, MAX_RAMP_GRAPHEMES).join('')
}

// Coerce any value into a complete, legal RenderSettings. The optional
// sourceKind tightens the column ceiling for a live source; omit it for
// settings-only transport (share links) where the store re-clamps on commit.
export function sanitizeSettings(raw: unknown, sourceKind?: SourceKind | null): RenderSettings {
  const d = DEFAULT_SETTINGS
  const source: Record<string, unknown> =
    typeof raw === 'object' && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {}
  const mode = whitelist<GlyphMode>(source.mode, GLYPH_MODES, d.mode)
  const columnCeiling = maxColumnsForMode(mode, sourceKind)
  return {
    mode,
    columns: Math.round(clampNumber(source.columns, COLUMN_MIN, columnCeiling, Math.min(d.columns, columnCeiling))),
    brightness: clampNumber(source.brightness, SETTING_RANGES.brightness.min, SETTING_RANGES.brightness.max, d.brightness),
    contrast: clampNumber(source.contrast, SETTING_RANGES.contrast.min, SETTING_RANGES.contrast.max, d.contrast),
    gamma: clampNumber(source.gamma, SETTING_RANGES.gamma.min, SETTING_RANGES.gamma.max, d.gamma),
    saturation: clampNumber(source.saturation, SETTING_RANGES.saturation.min, SETTING_RANGES.saturation.max, d.saturation),
    threshold: clampNumber(source.threshold, 0, 1, d.threshold),
    edge: clampNumber(source.edge, 0, 100, d.edge),
    invert: coerceBoolean(source.invert, d.invert),
    dither: whitelist(source.dither, DITHER_MODES, d.dither),
    colorMode: whitelist(source.colorMode, COLOR_MODES, d.colorMode),
    customRamp: sanitizeRamp(source.customRamp, d.customRamp),
    foreground: validColor(source.foreground, d.foreground),
    background: validColor(source.background, d.background),
    mapping: whitelist(source.mapping, MAPPING_MODES, d.mapping),
    subcell: whitelist(source.subcell, SUBCELL_MODES, d.subcell),
    autoLevels: coerceBoolean(source.autoLevels, d.autoLevels),
    palette: whitelist(source.palette, PALETTE_IDS, d.palette),
    aidaCount: sanitizeAidaCount(source.aidaCount, d.aidaCount),
  }
}
