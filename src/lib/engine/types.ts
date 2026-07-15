// Runtime arrays are the single source of truth; the unions derive from them so
// enum whitelists elsewhere (url-codec, store) cannot silently drift.
export const GLYPH_MODES = [
  'ascii',
  'contour',
  'blocks',
  'braille',
  'halftone',
  'emoji',
  'custom',
  'illusion',
  'pixels',
  'lego',
  'perler',
  'stitch',
  'knit',
  'mc',
] as const
export type GlyphMode = (typeof GLYPH_MODES)[number]

// The five craft renderers, a subset of GLYPH_MODES. Kept as its own const array
// so CRAFT_PALETTES can key on it exhaustively and craft.ts can iterate it. The
// palette metadata module is the single source of truth for their color data.
export const CRAFT_IDS = ['lego', 'perler', 'stitch', 'knit', 'mc'] as const
export type CraftId = (typeof CRAFT_IDS)[number]
export const DITHER_MODES = [
  'none',
  'bayer',
  'floyd',
  'atkinson',
  'jarvis',
  'stucki',
  'sierra',
  'burkes',
  'bluenoise',
] as const
export type DitherMode = (typeof DITHER_MODES)[number]
export const COLOR_MODES = ['mono', 'source', 'duotone', 'palette'] as const
export type ColorMode = (typeof COLOR_MODES)[number]
export const MAPPING_MODES = ['density', 'structure'] as const
export type MappingMode = (typeof MAPPING_MODES)[number]
export const SUBCELL_MODES = ['1x1', '2x2', '2x3'] as const
export type SubcellMode = (typeof SUBCELL_MODES)[number]

export interface RenderSettings {
  mode: GlyphMode
  columns: number
  brightness: number
  contrast: number
  gamma: number
  saturation: number
  threshold: number
  edge: number
  invert: boolean
  dither: DitherMode
  colorMode: ColorMode
  customRamp: string
  foreground: string
  background: string
  // mapping = 'structure' is wired by the structural renderer stage; density is the
  // default. The remaining fields below drive subcell, auto-levels and palette color.
  mapping: MappingMode
  subcell: SubcellMode
  autoLevels: boolean
  palette: string
  // Cross-stitch fabric count (stitches per inch): only the stitch craft reads it,
  // driving the printed physical size. Constrained to the standard 11/14/16/18 set
  // by settings-guard; other modes ignore it.
  aidaCount: number
}

export interface GlyphCell {
  char: string
  color: string
  luminance: number
  // Optional per-cell background. Absent means today's behavior exactly (no
  // background emitted anywhere). Set by two-color renderers (half-block pixels);
  // consumed by every exporter and the raster/DOM previews.
  background?: string
}

// One palette color's usage in a finished craft render. code is the craft's real
// ordering key (BrickLink color id, Perler product code, DMC floss code, yarn
// name, Minecraft block id); count is how many cells resolved to it.
export interface CraftColorCount {
  name: string
  code: string
  hex: string
  count: number
}

// The bill-of-materials + physical-size record a craft render carries. counts is
// sorted descending by count and lists used colors only; totalCells equals
// columns * rows and the sum of every count. physical is the buildable size:
// widthMm/heightMm in millimetres plus a human-readable label per craft.
export interface CraftReport {
  craft: CraftId
  columns: number
  rows: number
  totalCells: number
  counts: CraftColorCount[]
  physical: { widthMm: number; heightMm: number; label: string }
}

export interface GlyphArtwork {
  rows: GlyphCell[][]
  text: string
  columns: number
  rowCount: number
  sourceAspect: number
  // Width/height of one drawn cell. Undefined means the default monospace glyph
  // metrics (GLYPH_CELL_ASPECT / GLYPH_LINE_HEIGHT) exactly as before. Craft
  // renders set it - 1.0 for square studs/beads/blocks/stitches, the knit gauge
  // ratio for knit - so the canvas preview and PNG match the square (or gauge)
  // physical pieces and the exported pattern chart instead of stretching.
  cellAspect?: number
  // Present only for craft renders (lego/perler/stitch/knit/mc): the per-render
  // bill of materials and physical dimensions. Absent for every other mode.
  craft?: CraftReport
}

export interface Sample {
  r: number
  g: number
  b: number
  a: number
  luminance: number
}

export interface Dimensions {
  columns: number
  rows: number
}

export const DEFAULT_SETTINGS: RenderSettings = {
  mode: 'ascii',
  columns: 72,
  brightness: 0,
  contrast: 12,
  gamma: 1,
  saturation: 100,
  threshold: 0.5,
  edge: 0,
  invert: false,
  dither: 'none',
  colorMode: 'mono',
  customRamp: ' .o+=#@',
  foreground: '#f4f4f5',
  background: '#0c0d0d',
  mapping: 'density',
  subcell: '1x1',
  autoLevels: false,
  palette: 'xterm256',
  aidaCount: 14,
}
