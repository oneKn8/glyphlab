// Preset system: a curated style gallery plus localStorage-backed named presets,
// per-mode setting memory, and session autosave. No image data is ever stored.
//
// All persistence goes through an injectable key/value store so the pure engine
// tests can run under node with a fake store. In the browser the default store
// is window.localStorage; where it is missing or throws (private mode, disabled
// storage, quota) every operation degrades to a safe no-op / null.

import type { RenderSettings } from './engine'
import { sanitizeSettings } from './settings-guard'

// A style gallery entry patches a subset of settings over a base. Every field is
// a valid RenderSettings field now that the engine unions include the full mode
// and dither sets.
export type SettingsPatch = Partial<RenderSettings>

export interface StylePreset {
  id: string
  name: string
  description: string
  patch: SettingsPatch
}

// Eight curated looks chosen to exercise the full new capability surface: each
// leans on a distinct combination of mode, mapping, subcell, dither, autoLevels,
// and color so no two read alike.
export const STYLE_GALLERY: StylePreset[] = [
  {
    id: 'newsprint-halftone',
    name: 'Newsprint Halftone',
    description: 'Clustered-dot print screen, high contrast, black ink on paper.',
    patch: {
      mode: 'halftone',
      colorMode: 'mono',
      autoLevels: true,
      contrast: 40,
      brightness: 4,
      foreground: '#111111',
      background: '#f4f1e8',
      dither: 'none',
    },
  },
  {
    id: 'fine-ascii-structure',
    name: 'Fine ASCII (Structure)',
    description: 'Dense structure-mapped ASCII that follows edges, not just tone.',
    patch: {
      mode: 'ascii',
      mapping: 'structure',
      columns: 160,
      colorMode: 'mono',
      contrast: 18,
      edge: 24,
      foreground: '#e8e8e8',
      background: '#0c0d0d',
    },
  },
  {
    id: 'sextant-photo',
    name: 'Sextant Photo',
    description: 'Legacy 2x3 sextant blocks in source color for photographic detail.',
    patch: {
      mode: 'blocks',
      subcell: '2x3',
      colorMode: 'source',
      saturation: 118,
      contrast: 16,
      autoLevels: true,
    },
  },
  {
    id: 'blue-noise-braille',
    name: 'Blue-Noise Braille',
    description: 'Braille dots stippled with a void-and-cluster blue-noise screen.',
    patch: {
      mode: 'braille',
      dither: 'bluenoise',
      colorMode: 'mono',
      threshold: 0.5,
      contrast: 22,
      foreground: '#f4f4f5',
      background: '#0c0d0d',
    },
  },
  {
    id: 'popart-emoji',
    name: 'Pop-Art Emoji',
    description: 'Emoji tiles quantized to a punchy pop-art palette.',
    patch: {
      mode: 'emoji',
      colorMode: 'palette',
      palette: 'popart',
      saturation: 150,
      contrast: 20,
      columns: 48,
    },
  },
  {
    id: 'phosphor-terminal',
    name: 'Phosphor Terminal',
    description: 'Duotone green-on-black phosphor glow of an old CRT terminal.',
    patch: {
      mode: 'ascii',
      colorMode: 'duotone',
      foreground: '#7dff9b',
      background: '#04140a',
      contrast: 26,
      gamma: 1.1,
    },
  },
  {
    id: 'illusion-poster',
    name: 'High-Contrast Illusion',
    description: 'Ordered-dither illusion ramp tuned for a stark two-tone poster.',
    patch: {
      mode: 'illusion',
      colorMode: 'mono',
      autoLevels: true,
      contrast: 55,
      threshold: 0.5,
      foreground: '#000000',
      background: '#ffffff',
    },
  },
  {
    id: 'contour-lineart',
    name: 'Contour Line-Art',
    description: 'Direction-mapped contour glyphs trace the image as clean line-art.',
    patch: {
      mode: 'contour',
      colorMode: 'mono',
      edge: 60,
      contrast: 20,
      foreground: '#0c0d0d',
      background: '#f6f6f4',
    },
  },
]

// Merge a gallery patch onto a base settings object without mutating the base.
export function applyStylePatch(base: RenderSettings, patch: SettingsPatch): RenderSettings {
  return { ...base, ...patch }
}

// --- storage guard --------------------------------------------------------

export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function resolveDefaultStore(): KeyValueStore | null {
  try {
    if (typeof globalThis !== 'undefined') {
      const candidate = (globalThis as { localStorage?: KeyValueStore }).localStorage
      if (candidate) {
        // Touch it to surface access errors (e.g. disabled storage) up front.
        const probe = '__glyphlab_probe__'
        candidate.setItem(probe, '1')
        candidate.removeItem(probe)
        return candidate
      }
    }
  } catch {
    return null
  }
  return null
}

let store: KeyValueStore | null = resolveDefaultStore()

// Test seam: inject a fake store (or null to force the no-storage path).
export function setPresetStore(next: KeyValueStore | null): void {
  store = next
}

function readJson<T>(key: string): T | null {
  if (!store) return null
  try {
    const raw = store.getItem(key)
    if (raw == null) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

// Returns false on any failure (missing store, quota exceeded, serialization).
function writeJson(key: string, value: unknown): boolean {
  if (!store) return false
  try {
    store.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

function removeKey(key: string): void {
  if (!store) return
  try {
    store.removeItem(key)
  } catch {
    // ignore
  }
}

// Every persisted settings object is fully validated on load: missing fields are
// filled from defaults, and any hostile or out-of-range value (mode:'bogus',
// columns:100000, unknown palette) is clamped or dropped. This is the guard that
// keeps a poisoned localStorage entry from ever reaching RENDERERS[mode].
function normalizeSettings(value: unknown): RenderSettings {
  return sanitizeSettings(value)
}

// --- named presets --------------------------------------------------------

const PRESETS_KEY = 'glyphlab.presets.v1'
const PRESETS_VERSION = 1
// Hard cap on how many stored presets we will parse and validate on load. Bounds
// the work a poisoned or oversized presets file can force, and keeps the list UI
// tractable. The raw array is sliced before validation so an enormous file never
// runs the (per-entry) sanitizer thousands of times.
const MAX_PRESETS = 100

export interface NamedPreset {
  name: string
  settings: RenderSettings
  savedAt: number
}

interface PresetsFile {
  version: number
  presets: NamedPreset[]
}

function readPresetsFile(): PresetsFile {
  const parsed = readJson<PresetsFile>(PRESETS_KEY)
  if (!parsed || parsed.version !== PRESETS_VERSION || !Array.isArray(parsed.presets)) {
    return { version: PRESETS_VERSION, presets: [] }
  }
  return {
    version: PRESETS_VERSION,
    presets: parsed.presets
      .slice(0, MAX_PRESETS)
      .filter((entry): entry is NamedPreset => typeof entry?.name === 'string')
      .map((entry) => ({
        name: entry.name,
        settings: normalizeSettings(entry.settings),
        savedAt: typeof entry.savedAt === 'number' ? entry.savedAt : 0,
      })),
  }
}

export function listPresets(): NamedPreset[] {
  return readPresetsFile().presets
}

// Saves (or overwrites by name) a named preset. Returns false if storage fails.
export function savePreset(name: string, settings: RenderSettings, now: () => number = Date.now): boolean {
  const trimmed = name.trim()
  if (trimmed.length === 0) return false
  const file = readPresetsFile()
  const entry: NamedPreset = { name: trimmed, settings: { ...settings }, savedAt: now() }
  const next = file.presets.filter((preset) => preset.name !== trimmed)
  next.push(entry)
  return writeJson(PRESETS_KEY, { version: PRESETS_VERSION, presets: next })
}

export function loadPreset(name: string): RenderSettings | null {
  const match = readPresetsFile().presets.find((preset) => preset.name === name)
  return match ? { ...match.settings } : null
}

export function deletePreset(name: string): boolean {
  const file = readPresetsFile()
  const next = file.presets.filter((preset) => preset.name !== name)
  if (next.length === file.presets.length) return false
  return writeJson(PRESETS_KEY, { version: PRESETS_VERSION, presets: next })
}

// --- per-mode memory ------------------------------------------------------

const MODE_MEMORY_KEY = 'glyphlab.modememory.v1'
const MODE_MEMORY_VERSION = 1

interface ModeMemoryFile {
  version: number
  modes: Record<string, RenderSettings>
}

function readModeMemory(): ModeMemoryFile {
  const parsed = readJson<ModeMemoryFile>(MODE_MEMORY_KEY)
  if (!parsed || parsed.version !== MODE_MEMORY_VERSION || typeof parsed.modes !== 'object' || parsed.modes === null) {
    return { version: MODE_MEMORY_VERSION, modes: {} }
  }
  return parsed
}

// Remembers the settings used with a given mode so switching modes can restore
// the last look chosen for it.
export function rememberModeSettings(mode: string, settings: RenderSettings): boolean {
  const file = readModeMemory()
  file.modes[mode] = { ...settings }
  return writeJson(MODE_MEMORY_KEY, { version: MODE_MEMORY_VERSION, modes: file.modes })
}

export function recallModeSettings(mode: string): RenderSettings | null {
  const remembered = readModeMemory().modes[mode]
  return remembered ? normalizeSettings(remembered) : null
}

// --- session autosave -----------------------------------------------------

const SESSION_KEY = 'glyphlab.session.v1'
const SESSION_VERSION = 1

interface SessionFile {
  version: number
  settings: RenderSettings
}

// Autosaves settings only (never image data) so a reload restores the workbench.
export function saveSession(settings: RenderSettings): boolean {
  return writeJson(SESSION_KEY, { version: SESSION_VERSION, settings: { ...settings } })
}

export function loadSession(): RenderSettings | null {
  const parsed = readJson<SessionFile>(SESSION_KEY)
  if (!parsed || parsed.version !== SESSION_VERSION) return null
  return normalizeSettings(parsed.settings)
}

export function clearSession(): void {
  removeKey(SESSION_KEY)
}
