import type { GlyphMode, RenderSettings } from './glyph-engine'

// Per-mode default patches applied when a mode is selected. Each renderer reads
// best at a different column density, dither and tone, so switching modes lands
// on a sensible starting point instead of carrying the previous mode's tuning.
export const MODE_DEFAULTS: Record<GlyphMode, Partial<RenderSettings>> = {
  ascii: { columns: 72, dither: 'none', contrast: 12, threshold: 0.5, mapping: 'density' },
  contour: { columns: 88, dither: 'none', contrast: 22, edge: 30, threshold: 0.35 },
  blocks: { columns: 64, dither: 'bayer', contrast: 18, threshold: 0.5, subcell: '1x1' },
  braille: { columns: 64, dither: 'floyd', contrast: 20, threshold: 0.5 },
  halftone: { columns: 84, dither: 'none', contrast: 16, threshold: 0.5, colorMode: 'mono' },
  emoji: { columns: 28, dither: 'none', contrast: 8, colorMode: 'source' },
  custom: { columns: 64, dither: 'none', contrast: 14, mapping: 'density' },
  illusion: { columns: 72, dither: 'bayer', contrast: 36, edge: 18 },
  // Terminal half-block pixels and the five craft renderers all read best in full
  // color at their own column densities; craft modes quantize to a physical
  // palette so they force colorMode to source (the palette does the reduction).
  pixels: { columns: 100, colorMode: 'source', dither: 'none' },
  lego: { columns: 48, colorMode: 'source' },
  perler: { columns: 58, colorMode: 'source' },
  stitch: { columns: 90, colorMode: 'source' },
  knit: { columns: 60, colorMode: 'source' },
  mc: { columns: 64, colorMode: 'source' },
}
