export type GlyphMode =
  | 'ascii'
  | 'contour'
  | 'blocks'
  | 'braille'
  | 'halftone'
  | 'emoji'
  | 'custom'
  | 'illusion'
export type DitherMode =
  | 'none'
  | 'bayer'
  | 'floyd'
  | 'atkinson'
  | 'jarvis'
  | 'stucki'
  | 'sierra'
  | 'burkes'
  | 'bluenoise'
export type ColorMode = 'mono' | 'source' | 'duotone' | 'palette'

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
  mapping: 'density' | 'structure'
  subcell: '1x1' | '2x2' | '2x3'
  autoLevels: boolean
  palette: string
}

export interface GlyphCell {
  char: string
  color: string
  luminance: number
}

export interface GlyphArtwork {
  rows: GlyphCell[][]
  text: string
  columns: number
  rowCount: number
  sourceAspect: number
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
}
