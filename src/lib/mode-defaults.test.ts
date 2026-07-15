import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type GlyphMode } from './glyph-engine'
import { MODE_DEFAULTS } from './mode-defaults'

const ALL_MODES: GlyphMode[] = [
  'ascii', 'contour', 'blocks', 'braille', 'halftone', 'emoji', 'custom', 'illusion',
  'pixels', 'lego', 'perler', 'stitch', 'knit', 'mc',
]

describe('MODE_DEFAULTS', () => {
  it('defines a patch for every mode', () => {
    expect(Object.keys(MODE_DEFAULTS).sort()).toEqual([...ALL_MODES].sort())
  })

  it('produces valid settings when merged onto the defaults', () => {
    for (const mode of ALL_MODES) {
      const merged = { ...DEFAULT_SETTINGS, ...MODE_DEFAULTS[mode], mode }
      expect(merged.columns).toBeGreaterThan(0)
      expect(merged.mode).toBe(mode)
    }
  })
})
