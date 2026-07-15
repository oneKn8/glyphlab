import type { ColorMode, RenderSettings, Sample } from './types'

export interface Rgb {
  r: number
  g: number
  b: number
}

export interface OkLab {
  L: number
  a: number
  b: number
}

export function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value))
}

export function hexToRgb(hex: string): Rgb {
  const normalized = hex.replace('#', '')
  const value = Number.parseInt(normalized.length === 3
    ? normalized.split('').map((part) => part + part).join('')
    : normalized, 16)
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  }
}

export function mixColor(from: Rgb, to: Rgb, amount: number): Rgb {
  return {
    r: Math.round(from.r + (to.r - from.r) * amount),
    g: Math.round(from.g + (to.g - from.g) * amount),
    b: Math.round(from.b + (to.b - from.b) * amount),
  }
}

export function cssRgb(r: number, g: number, b: number) {
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`
}

function linearizeSrgb(channel: number) {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function encodeSrgb(value: number) {
  return value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055
}

export function perceivedLuminance(r: number, g: number, b: number) {
  const linear = 0.2126 * linearizeSrgb(r) + 0.7152 * linearizeSrgb(g) + 0.0722 * linearizeSrgb(b)
  return clamp(encodeSrgb(linear))
}

// sRGB (0-255) to OKLab, using Bjorn Ottosson's published matrices. Input is
// linearized first, so the L channel tracks perceptual lightness.
export function rgbToOkLab(r: number, g: number, b: number): OkLab {
  const lr = linearizeSrgb(r)
  const lg = linearizeSrgb(g)
  const lb = linearizeSrgb(b)

  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb

  const l_ = Math.cbrt(l)
  const m_ = Math.cbrt(m)
  const s_ = Math.cbrt(s)

  return {
    L: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
  }
}

export function okLabDistanceSq(a: OkLab, b: OkLab) {
  const dL = a.L - b.L
  const da = a.a - b.a
  const db = a.b - b.b
  return dL * dL + da * da + db * db
}

// Palette entries cache their OKLab coordinates so repeated nearest lookups do
// not re-run the cube-root conversion for the palette side.
export interface PaletteEntry extends Rgb {
  lab: OkLab
}

export function toPaletteEntry(r: number, g: number, b: number): PaletteEntry {
  return { r, g, b, lab: rgbToOkLab(r, g, b) }
}

function buildPalette(colors: Array<[number, number, number]>): PaletteEntry[] {
  return colors.map(([r, g, b]) => toPaletteEntry(r, g, b))
}

export function nearestInPalette<T extends PaletteEntry>(color: Rgb, palette: T[]): T {
  const lab = rgbToOkLab(color.r, color.g, color.b)
  let best = palette[0]
  let bestDistance = Number.POSITIVE_INFINITY
  for (const entry of palette) {
    const distance = okLabDistanceSq(lab, entry.lab)
    if (distance < bestDistance) {
      bestDistance = distance
      best = entry
    }
  }
  return best
}

// Index of the nearest palette entry by OKLab distance. Used by ANSI 16/256
// export profiles, which need the integer color index for the escape sequence.
export function nearestPaletteIndex(color: Rgb, palette: PaletteEntry[]): number {
  const lab = rgbToOkLab(color.r, color.g, color.b)
  let best = 0
  let bestDistance = Number.POSITIVE_INFINITY
  for (let i = 0; i < palette.length; i += 1) {
    const distance = okLabDistanceSq(lab, palette[i].lab)
    if (distance < bestDistance) {
      bestDistance = distance
      best = i
    }
  }
  return best
}

// Standard xterm/VGA ANSI 16-color palette.
const ANSI_16_HEX = [
  '#000000', '#800000', '#008000', '#808000',
  '#000080', '#800080', '#008080', '#c0c0c0',
  '#808080', '#ff0000', '#00ff00', '#ffff00',
  '#0000ff', '#ff00ff', '#00ffff', '#ffffff',
] as const

export const ANSI_16: PaletteEntry[] = ANSI_16_HEX.map((hex) => {
  const { r, g, b } = hexToRgb(hex)
  return toPaletteEntry(r, g, b)
})

// The six intensity steps used by the xterm 6x6x6 color cube.
const CUBE_STEPS = [0, 95, 135, 175, 215, 255]

function cubeLevel(channel: number) {
  let best = 0
  let bestDistance = Number.POSITIVE_INFINITY
  for (let level = 0; level < CUBE_STEPS.length; level += 1) {
    const distance = Math.abs(channel - CUBE_STEPS[level])
    if (distance < bestDistance) {
      bestDistance = distance
      best = level
    }
  }
  return best
}

// Exact color for an xterm 256 index: 0-15 system, 16-231 cube, 232-255 grays.
export function xterm256ToRgb(index: number): Rgb {
  if (index < 16) return hexToRgb(ANSI_16_HEX[index])
  if (index >= 232) {
    const value = 8 + (index - 232) * 10
    return { r: value, g: value, b: value }
  }
  const n = index - 16
  return {
    r: CUBE_STEPS[Math.floor(n / 36) % 6],
    g: CUBE_STEPS[Math.floor(n / 6) % 6],
    b: CUBE_STEPS[n % 6],
  }
}

// Nearest xterm 256 index using exact cube/gray math: quantize to the closest
// cube cell and the closest gray step, then keep whichever is nearer in RGB.
// System colors 0-15 are excluded so results never depend on terminal themes.
export function nearestXterm256(color: Rgb): number {
  const { r, g, b } = color
  const cubeIndex = 16 + 36 * cubeLevel(r) + 6 * cubeLevel(g) + cubeLevel(b)
  const cube = xterm256ToRgb(cubeIndex)
  const cubeDistance = (r - cube.r) ** 2 + (g - cube.g) ** 2 + (b - cube.b) ** 2

  const grayStep = clamp(Math.round((((r + g + b) / 3) - 8) / 10), 0, 23)
  const grayIndex = 232 + grayStep
  const gray = xterm256ToRgb(grayIndex)
  const grayDistance = (r - gray.r) ** 2 + (g - gray.g) ** 2 + (b - gray.b) ** 2

  return grayDistance < cubeDistance ? grayIndex : cubeIndex
}

function buildXterm256(): PaletteEntry[] {
  const entries: PaletteEntry[] = []
  for (let index = 0; index < 256; index += 1) {
    const { r, g, b } = xterm256ToRgb(index)
    entries.push(toPaletteEntry(r, g, b))
  }
  return entries
}

export const XTERM_256: PaletteEntry[] = buildXterm256()

// Curated art palettes. gameboy = the original DMG four-tone green LCD; cga16 =
// the authentic IBM CGA 16-color text palette.
export const GAMEBOY: PaletteEntry[] = buildPalette([
  [15, 56, 15],
  [48, 98, 48],
  [139, 172, 15],
  [155, 188, 15],
])

export const CGA_16: PaletteEntry[] = buildPalette([
  [0, 0, 0], [0, 0, 170], [0, 170, 0], [0, 170, 170],
  [170, 0, 0], [170, 0, 170], [170, 85, 0], [170, 170, 170],
  [85, 85, 85], [85, 85, 255], [85, 255, 85], [85, 255, 255],
  [255, 85, 85], [255, 85, 255], [255, 255, 85], [255, 255, 255],
])

// popart = a punchy Warhol/Lichtenstein screen-print palette for the pop-art
// style gallery entry (hot magenta, primary yellow, cyan, red, orange, green,
// near-black ink, paper white).
export const POPART: PaletteEntry[] = buildPalette([
  [236, 0, 140],
  [255, 222, 23],
  [0, 174, 239],
  [237, 28, 36],
  [245, 130, 32],
  [0, 166, 81],
  [17, 17, 17],
  [245, 245, 245],
])

export const PALETTES: Record<string, PaletteEntry[]> = {
  terminal16: ANSI_16,
  xterm256: XTERM_256,
  gameboy: GAMEBOY,
  cga16: CGA_16,
  popart: POPART,
}

// The canonical set of palette ids. The share-link codec derives its palette
// whitelist from this so the two can never drift out of sync.
export const PALETTE_IDS: string[] = Object.keys(PALETTES)

export function resolvePalette(id: string): PaletteEntry[] {
  return PALETTES[id] ?? XTERM_256
}

// Per-render color state. The duotone endpoints and the resolved palette depend
// only on settings, not on the cell, so parsing/resolving them once per render
// (via createColorContext) removes a hex parse and a palette lookup from the
// hot per-cell path.
export interface ColorContext {
  mode: ColorMode
  foreground: string
  duotoneBackground: Rgb
  duotoneForeground: Rgb
  palette: PaletteEntry[]
}

export function createColorContext(settings: RenderSettings): ColorContext {
  return {
    mode: settings.colorMode,
    foreground: settings.foreground,
    duotoneBackground: hexToRgb(settings.background),
    duotoneForeground: hexToRgb(settings.foreground),
    palette: resolvePalette(settings.palette),
  }
}

export function colorFromContext(sample: Sample, context: ColorContext): string {
  if (context.mode === 'source') return cssRgb(sample.r, sample.g, sample.b)
  if (context.mode === 'duotone') {
    const mixed = mixColor(context.duotoneBackground, context.duotoneForeground, sample.luminance)
    return cssRgb(mixed.r, mixed.g, mixed.b)
  }
  if (context.mode === 'palette') {
    const entry = nearestInPalette({ r: sample.r, g: sample.g, b: sample.b }, context.palette)
    return cssRgb(entry.r, entry.g, entry.b)
  }
  return context.foreground
}

// Single-cell convenience that builds the context inline. Renderers should build
// the context once per render and call colorFromContext per cell instead.
export function cellColor(sample: Sample, settings: RenderSettings): string {
  return colorFromContext(sample, createColorContext(settings))
}
