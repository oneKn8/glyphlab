import { afterEach, describe, expect, it } from 'vitest'
import {
  applyStylePatch,
  clearSession,
  deletePreset,
  listPresets,
  loadPreset,
  loadSession,
  recallModeSettings,
  rememberModeSettings,
  savePreset,
  saveSession,
  setPresetStore,
  STYLE_GALLERY,
  type KeyValueStore,
} from './presets'
import { DEFAULT_SETTINGS, type RenderSettings } from './engine'

function fakeStore() {
  const map = new Map<string, string>()
  const store: KeyValueStore & { map: Map<string, string>; raw: (k: string) => string | null } = {
    map,
    raw: (k) => (map.has(k) ? map.get(k)! : null),
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => { map.set(k, v) },
    removeItem: (k) => { map.delete(k) },
  }
  return store
}

function quotaStore(): KeyValueStore {
  return {
    getItem: () => null,
    setItem: () => { throw new DOMException('quota', 'QuotaExceededError') },
    removeItem: () => {},
  }
}

function settings(overrides: Partial<RenderSettings>): RenderSettings {
  return { ...DEFAULT_SETTINGS, ...overrides }
}

afterEach(() => {
  setPresetStore(null)
})

describe('STYLE_GALLERY', () => {
  it('has exactly eight curated looks with unique ids and names', () => {
    expect(STYLE_GALLERY).toHaveLength(8)
    expect(new Set(STYLE_GALLERY.map((s) => s.id)).size).toBe(8)
    expect(new Set(STYLE_GALLERY.map((s) => s.name)).size).toBe(8)
  })

  it('gives every look a name, description, and non-empty patch', () => {
    for (const style of STYLE_GALLERY) {
      expect(style.name.length).toBeGreaterThan(0)
      expect(style.description.length).toBeGreaterThan(0)
      expect(Object.keys(style.patch).length).toBeGreaterThan(0)
    }
  })

  it('covers the intended breadth of the capability surface', () => {
    const modes = new Set(STYLE_GALLERY.map((s) => s.patch.mode))
    expect(modes).toEqual(new Set(['halftone', 'ascii', 'blocks', 'braille', 'emoji', 'illusion', 'contour']))
    expect(STYLE_GALLERY.some((s) => s.patch.mapping === 'structure')).toBe(true)
    expect(STYLE_GALLERY.some((s) => s.patch.subcell === '2x3')).toBe(true)
    expect(STYLE_GALLERY.some((s) => s.patch.dither === 'bluenoise')).toBe(true)
    expect(STYLE_GALLERY.some((s) => s.patch.colorMode === 'palette')).toBe(true)
    expect(STYLE_GALLERY.some((s) => s.patch.autoLevels === true)).toBe(true)
  })

  it('applies a patch over base settings without mutating the base', () => {
    const base = settings({ mode: 'ascii' })
    const merged = applyStylePatch(base, STYLE_GALLERY[0].patch)
    expect(merged.mode).toBe('halftone')
    expect(base.mode).toBe('ascii')
  })
})

describe('named presets', () => {
  it('saves, lists, loads, and deletes presets', () => {
    setPresetStore(fakeStore())
    expect(listPresets()).toEqual([])
    expect(savePreset('Sunset', settings({ mode: 'blocks', columns: 90 }))).toBe(true)
    expect(savePreset('Terminal', settings({ mode: 'ascii', colorMode: 'duotone' }))).toBe(true)

    const names = listPresets().map((p) => p.name)
    expect(names).toContain('Sunset')
    expect(names).toContain('Terminal')

    const loaded = loadPreset('Sunset')
    expect(loaded?.mode).toBe('blocks')
    expect(loaded?.columns).toBe(90)

    expect(deletePreset('Sunset')).toBe(true)
    expect(loadPreset('Sunset')).toBeNull()
    expect(deletePreset('Sunset')).toBe(false)
    expect(listPresets().map((p) => p.name)).toEqual(['Terminal'])
  })

  it('overwrites a preset saved under an existing name', () => {
    setPresetStore(fakeStore())
    savePreset('Look', settings({ columns: 40 }))
    savePreset('Look', settings({ columns: 120 }))
    expect(listPresets()).toHaveLength(1)
    expect(loadPreset('Look')?.columns).toBe(120)
  })

  it('rejects blank names', () => {
    setPresetStore(fakeStore())
    expect(savePreset('   ', DEFAULT_SETTINGS)).toBe(false)
    expect(listPresets()).toEqual([])
  })

  it('is quota-error safe (returns false, never throws)', () => {
    setPresetStore(quotaStore())
    expect(() => savePreset('X', DEFAULT_SETTINGS)).not.toThrow()
    expect(savePreset('X', DEFAULT_SETTINGS)).toBe(false)
  })

  it('ignores presets stored under a mismatched schema version', () => {
    const store = fakeStore()
    setPresetStore(store)
    store.setItem('glyphlab.presets.v1', JSON.stringify({ version: 99, presets: [{ name: 'Old', settings: DEFAULT_SETTINGS }] }))
    expect(listPresets()).toEqual([])
  })

  it('normalizes a preset that predates newer settings fields', () => {
    const store = fakeStore()
    setPresetStore(store)
    const partial = { mode: 'blocks', columns: 64 }
    store.setItem('glyphlab.presets.v1', JSON.stringify({ version: 1, presets: [{ name: 'Legacy', settings: partial, savedAt: 1 }] }))
    const loaded = loadPreset('Legacy')!
    expect(loaded.mode).toBe('blocks')
    expect(loaded.subcell).toBe(DEFAULT_SETTINGS.subcell)
    expect(loaded.palette).toBe(DEFAULT_SETTINGS.palette)
  })
})

describe('poisoned storage is sanitized on load', () => {
  it('sanitizes a poisoned preset to legal values instead of surfacing it raw', () => {
    const store = fakeStore()
    setPresetStore(store)
    store.setItem(
      'glyphlab.presets.v1',
      JSON.stringify({
        version: 1,
        presets: [{ name: 'Evil', settings: { mode: 'rootkit', columns: 100000, gamma: 1e9, palette: 'nope' }, savedAt: 1 }],
      }),
    )
    const loaded = loadPreset('Evil')!
    expect(loaded.mode).toBe(DEFAULT_SETTINGS.mode)
    expect(loaded.columns).toBeLessThanOrEqual(160)
    expect(loaded.columns).toBeGreaterThanOrEqual(8)
    expect(loaded.gamma).toBeLessThanOrEqual(4)
    expect(loaded.palette).toBe(DEFAULT_SETTINGS.palette)
  })

  it('drops entries without a string name and caps the loaded list at 100', () => {
    const store = fakeStore()
    setPresetStore(store)
    const presets: unknown[] = [
      { name: 'Bogus', settings: { mode: 'nope', columns: 99999 }, savedAt: 1 },
      { name: 42, settings: DEFAULT_SETTINGS, savedAt: 2 },
    ]
    for (let i = 0; i < 150; i += 1) presets.push({ name: `P${i}`, settings: DEFAULT_SETTINGS, savedAt: i })
    store.setItem('glyphlab.presets.v1', JSON.stringify({ version: 1, presets }))
    const list = listPresets()
    expect(list.length).toBeLessThanOrEqual(100)
    expect(list.every((p) => typeof p.name === 'string')).toBe(true)
    // The valid-name-but-hostile-settings entry survives with sanitized values.
    const bogus = list.find((p) => p.name === 'Bogus')!
    expect(bogus.settings.mode).toBe(DEFAULT_SETTINGS.mode)
    expect(bogus.settings.columns).toBeLessThanOrEqual(160)
  })
})

describe('per-mode memory', () => {
  it('remembers and recalls settings per mode', () => {
    setPresetStore(fakeStore())
    expect(recallModeSettings('braille')).toBeNull()
    rememberModeSettings('braille', settings({ mode: 'braille', threshold: 0.7 }))
    rememberModeSettings('emoji', settings({ mode: 'emoji', columns: 30 }))
    expect(recallModeSettings('braille')?.threshold).toBe(0.7)
    expect(recallModeSettings('emoji')?.columns).toBe(30)
  })
})

describe('session autosave', () => {
  it('saves and restores settings only', () => {
    setPresetStore(fakeStore())
    expect(loadSession()).toBeNull()
    expect(saveSession(settings({ mode: 'illusion', contrast: 40 }))).toBe(true)
    const restored = loadSession()!
    expect(restored.mode).toBe('illusion')
    expect(restored.contrast).toBe(40)
    clearSession()
    expect(loadSession()).toBeNull()
  })

  it('ignores a session with a mismatched schema version', () => {
    const store = fakeStore()
    setPresetStore(store)
    store.setItem('glyphlab.session.v1', JSON.stringify({ version: 42, settings: DEFAULT_SETTINGS }))
    expect(loadSession()).toBeNull()
  })
})

describe('no-storage environment', () => {
  it('degrades every operation to a safe no-op', () => {
    setPresetStore(null)
    expect(listPresets()).toEqual([])
    expect(savePreset('X', DEFAULT_SETTINGS)).toBe(false)
    expect(loadPreset('X')).toBeNull()
    expect(deletePreset('X')).toBe(false)
    expect(saveSession(DEFAULT_SETTINGS)).toBe(false)
    expect(loadSession()).toBeNull()
    expect(recallModeSettings('ascii')).toBeNull()
    expect(rememberModeSettings('ascii', DEFAULT_SETTINGS)).toBe(false)
    expect(() => clearSession()).not.toThrow()
  })
})
