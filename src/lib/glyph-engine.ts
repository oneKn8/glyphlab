export type GlyphMode = 'ascii' | 'blocks' | 'braille' | 'emoji' | 'custom' | 'illusion'
export type DitherMode = 'none' | 'bayer' | 'floyd'
export type ColorMode = 'mono' | 'source' | 'duotone'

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

interface Sample {
  r: number
  g: number
  b: number
  a: number
  luminance: number
}

const ASCII_RAMP = ' .,:;irsXA253hMHGS#9B&@'
const BLOCK_RAMP = ' ░▒▓█'
const ILLUSION_RAMP = '  ·:+x#█'
const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

const EMOJI_PALETTE = [
  { char: '⚫', rgb: [24, 24, 27] },
  { char: '🟤', rgb: [121, 85, 72] },
  { char: '🟥', rgb: [220, 38, 38] },
  { char: '🍊', rgb: [249, 115, 22] },
  { char: '🟧', rgb: [245, 142, 36] },
  { char: '🌕', rgb: [250, 204, 21] },
  { char: '🟨', rgb: [253, 224, 71] },
  { char: '🟩', rgb: [34, 197, 94] },
  { char: '🌲', rgb: [21, 128, 61] },
  { char: '🩵', rgb: [103, 232, 249] },
  { char: '🟦', rgb: [37, 99, 235] },
  { char: '🌊', rgb: [14, 116, 144] },
  { char: '🟪', rgb: [147, 51, 234] },
  { char: '🍇', rgb: [109, 40, 217] },
  { char: '🩷', rgb: [244, 114, 182] },
  { char: '🌸', rgb: [251, 113, 133] },
  { char: '⬜', rgb: [244, 244, 245] },
  { char: '☁️', rgb: [212, 212, 216] },
] as const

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
}

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value))
}

function hexToRgb(hex: string) {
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

function mixColor(from: { r: number; g: number; b: number }, to: { r: number; g: number; b: number }, amount: number) {
  return {
    r: Math.round(from.r + (to.r - from.r) * amount),
    g: Math.round(from.g + (to.g - from.g) * amount),
    b: Math.round(from.b + (to.b - from.b) * amount),
  }
}

function cssRgb(r: number, g: number, b: number) {
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`
}

function linearizeSrgb(channel: number) {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function encodeSrgb(value: number) {
  return value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055
}

function perceivedLuminance(r: number, g: number, b: number) {
  const linear = 0.2126 * linearizeSrgb(r) + 0.7152 * linearizeSrgb(g) + 0.0722 * linearizeSrgb(b)
  return clamp(encodeSrgb(linear))
}

function graphemes(value: string) {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    return Array.from(segmenter.segment(value), ({ segment }) => segment)
  }
  return Array.from(value)
}

function getRamp(settings: RenderSettings) {
  switch (settings.mode) {
    case 'blocks': return graphemes(BLOCK_RAMP)
    case 'custom': {
      const ramp = graphemes(settings.customRamp)
      return ramp.length > 1 ? ramp : graphemes(' ' + settings.customRamp)
    }
    case 'illusion': return graphemes(ILLUSION_RAMP)
    default: return graphemes(ASCII_RAMP)
  }
}

export function targetDimensions(width: number, height: number, settings: Pick<RenderSettings, 'mode' | 'columns'>) {
  const columns = Math.max(8, Math.round(settings.columns))
  const aspectCorrection = settings.mode === 'emoji' ? 0.95 : 0.52
  const rows = Math.max(1, Math.round((height / width) * columns * aspectCorrection))
  return { columns, rows }
}

function averageRegion(
  image: ImageData,
  cellX: number,
  cellY: number,
  sampleWidth: number,
  sampleHeight: number,
  background: { r: number; g: number; b: number },
): Sample {
  const x0 = Math.floor((cellX / sampleWidth) * image.width)
  const x1 = Math.max(x0 + 1, Math.floor(((cellX + 1) / sampleWidth) * image.width))
  const y0 = Math.floor((cellY / sampleHeight) * image.height)
  const y1 = Math.max(y0 + 1, Math.floor(((cellY + 1) / sampleHeight) * image.height))
  let r = 0
  let g = 0
  let b = 0
  let a = 0
  let count = 0

  for (let y = y0; y < Math.min(y1, image.height); y += 1) {
    for (let x = x0; x < Math.min(x1, image.width); x += 1) {
      const index = (y * image.width + x) * 4
      const alpha = image.data[index + 3] / 255
      r += image.data[index] * alpha + background.r * (1 - alpha)
      g += image.data[index + 1] * alpha + background.g * (1 - alpha)
      b += image.data[index + 2] * alpha + background.b * (1 - alpha)
      a += image.data[index + 3]
      count += 1
    }
  }

  const safeCount = Math.max(1, count)
  r /= safeCount
  g /= safeCount
  b /= safeCount
  return {
    r,
    g,
    b,
    a: a / safeCount,
    luminance: perceivedLuminance(r, g, b),
  }
}

function createSamples(image: ImageData, width: number, height: number, settings: RenderSettings) {
  const background = hexToRgb(settings.background)
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => averageRegion(image, x, y, width, height, background)),
  )
}

function adjustSamples(samples: Sample[][], settings: RenderSettings) {
  const saturation = settings.saturation / 100
  const contrast = 1 + settings.contrast / 60
  const brightness = settings.brightness / 100
  const gamma = Math.max(0.2, settings.gamma)
  const adjusted = samples.map((row) => row.map((sample) => {
    const gray = sample.luminance * 255
    const r = clamp((gray + (sample.r - gray) * saturation) / 255) * 255
    const g = clamp((gray + (sample.g - gray) * saturation) / 255) * 255
    const b = clamp((gray + (sample.b - gray) * saturation) / 255) * 255
    let luminance = clamp((sample.luminance - 0.5) * contrast + 0.5 + brightness)
    luminance = Math.pow(luminance, 1 / gamma)
    if (settings.invert) luminance = 1 - luminance
    return { ...sample, r, g, b, luminance }
  }))

  if (settings.edge <= 0 || adjusted.length < 3 || adjusted[0].length < 3) return adjusted

  const amount = settings.edge / 100
  return adjusted.map((row, y) => row.map((sample, x) => {
    if (x === 0 || y === 0 || y === adjusted.length - 1 || x === row.length - 1) return sample
    const tl = adjusted[y - 1][x - 1].luminance
    const tc = adjusted[y - 1][x].luminance
    const tr = adjusted[y - 1][x + 1].luminance
    const ml = adjusted[y][x - 1].luminance
    const mr = adjusted[y][x + 1].luminance
    const bl = adjusted[y + 1][x - 1].luminance
    const bc = adjusted[y + 1][x].luminance
    const br = adjusted[y + 1][x + 1].luminance
    const gx = -tl + tr - 2 * ml + 2 * mr - bl + br
    const gy = -tl - 2 * tc - tr + bl + 2 * bc + br
    const edge = clamp(Math.hypot(gx, gy))
    return { ...sample, luminance: clamp(sample.luminance * (1 - amount) + edge * amount) }
  }))
}

function ditherLuminance(samples: Sample[][], settings: RenderSettings, levels: number) {
  const values = samples.map((row) => row.map((sample) => sample.luminance))
  const dither = settings.mode === 'illusion' && settings.dither === 'none' ? 'bayer' : settings.dither
  if (dither === 'bayer') {
    return values.map((row, y) => row.map((value, x) => {
      const offset = (BAYER_4[y % 4][x % 4] / 16 - 0.5) / Math.max(2, levels - 1)
      return clamp(value + offset)
    }))
  }
  if (dither !== 'floyd') return values

  const step = 1 / Math.max(1, levels - 1)
  for (let y = 0; y < values.length; y += 1) {
    for (let x = 0; x < values[y].length; x += 1) {
      const oldValue = clamp(values[y][x])
      const nextValue = Math.round(oldValue / step) * step
      const error = oldValue - nextValue
      values[y][x] = clamp(nextValue)
      if (x + 1 < values[y].length) values[y][x + 1] += error * 7 / 16
      if (y + 1 < values.length) {
        if (x > 0) values[y + 1][x - 1] += error * 3 / 16
        values[y + 1][x] += error * 5 / 16
        if (x + 1 < values[y].length) values[y + 1][x + 1] += error / 16
      }
    }
  }
  return values
}

function cellColor(sample: Sample, settings: RenderSettings) {
  if (settings.colorMode === 'source') return cssRgb(sample.r, sample.g, sample.b)
  if (settings.colorMode === 'duotone') {
    const background = hexToRgb(settings.background)
    const foreground = hexToRgb(settings.foreground)
    const mixed = mixColor(background, foreground, sample.luminance)
    return cssRgb(mixed.r, mixed.g, mixed.b)
  }
  return settings.foreground
}

function nearestEmoji(sample: Sample) {
  let closest: (typeof EMOJI_PALETTE)[number] = EMOJI_PALETTE[0]
  let distance = Number.POSITIVE_INFINITY
  for (const emoji of EMOJI_PALETTE) {
    const [r, g, b] = emoji.rgb
    const nextDistance = 2 * (sample.r - r) ** 2 + 4 * (sample.g - g) ** 2 + 3 * (sample.b - b) ** 2
    if (nextDistance < distance) {
      closest = emoji
      distance = nextDistance
    }
  }
  return closest.char
}

function renderBraille(image: ImageData, settings: RenderSettings, columns: number, rows: number): GlyphArtwork {
  const samples = adjustSamples(createSamples(image, columns * 2, rows * 4, settings), settings)
  const values = ditherLuminance(samples, settings, 2)
  const dotBits = [
    [0x01, 0x08],
    [0x02, 0x10],
    [0x04, 0x20],
    [0x40, 0x80],
  ]
  const outputRows: GlyphCell[][] = []

  for (let cellY = 0; cellY < rows; cellY += 1) {
    const outputRow: GlyphCell[] = []
    for (let cellX = 0; cellX < columns; cellX += 1) {
      let bits = 0
      let luminance = 0
      let r = 0
      let g = 0
      let b = 0
      for (let dotY = 0; dotY < 4; dotY += 1) {
        for (let dotX = 0; dotX < 2; dotX += 1) {
          const y = cellY * 4 + dotY
          const x = cellX * 2 + dotX
          const sample = samples[y][x]
          const value = values[y][x]
          if (value >= settings.threshold) bits |= dotBits[dotY][dotX]
          luminance += value
          r += sample.r
          g += sample.g
          b += sample.b
        }
      }
      const sample = { r: r / 8, g: g / 8, b: b / 8, a: 255, luminance: luminance / 8 }
      outputRow.push({
        char: String.fromCodePoint(0x2800 + bits),
        color: cellColor(sample, settings),
        luminance: sample.luminance,
      })
    }
    outputRows.push(outputRow)
  }
  return makeArtwork(outputRows, image)
}

function makeArtwork(rows: GlyphCell[][], image: ImageData): GlyphArtwork {
  return {
    rows,
    text: rows.map((row) => row.map((cell) => cell.char).join('').replace(/ +$/u, '')).join('\n'),
    columns: rows[0]?.length ?? 0,
    rowCount: rows.length,
    sourceAspect: image.width / image.height,
  }
}

export function renderGlyphs(image: ImageData, settings: RenderSettings): GlyphArtwork {
  const { columns, rows } = targetDimensions(image.width, image.height, settings)
  if (settings.mode === 'braille') return renderBraille(image, settings, columns, rows)

  const samples = adjustSamples(createSamples(image, columns, rows, settings), settings)
  const ramp = getRamp(settings)
  const values = ditherLuminance(samples, settings, ramp.length)
  const outputRows = samples.map((row, y) => row.map((sample, x): GlyphCell => {
    const value = values[y][x]
    if (settings.mode === 'emoji') {
      return { char: nearestEmoji(sample), color: '#ffffff', luminance: value }
    }
    const index = Math.min(ramp.length - 1, Math.floor(value * ramp.length))
    return {
      char: ramp[index],
      color: cellColor({ ...sample, luminance: value }, settings),
      luminance: value,
    }
  }))
  return makeArtwork(outputRows, image)
}

export function imageDataFromPixels(width: number, height: number, pixels: number[]) {
  return new ImageData(new Uint8ClampedArray(pixels), width, height)
}
