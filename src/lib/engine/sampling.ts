import type { Dimensions, GlyphArtwork, GlyphCell, RenderSettings, Sample } from './types'
import { clamp, hexToRgb, perceivedLuminance } from './color'
import { GLYPH_CELL_ASPECT, GLYPH_LINE_HEIGHT } from '../raster'
import { KNIT_GAUGE } from './craft-palettes'

// The aspect correction is the drawn cell's width/height ratio: with
// rows = round((h/w) * columns * correction) the rendered image keeps the
// source's shape (a circle stays a circle) on screen and in export.
//
// - pixels stacks two samples per character cell but still emits `rows` lines of
//   full line height, so its on-screen geometry equals a plain full-cell render.
//   The correction is therefore the rasterizer's own cell ratio (imported so the
//   two cannot drift), NOT double it - the 2x subsampling buys vertical detail,
//   not vertical size, so counting it here (the old 1.04) stretched pixels ~1.9x.
// - craft studs/beads/blocks/stitches are square (1.0); a knit stitch is wider
//   than tall, so rows outnumber stitches by the gauge ratio rows/stitches.
const PIXELS_ASPECT = GLYPH_CELL_ASPECT / GLYPH_LINE_HEIGHT
const KNIT_ASPECT = KNIT_GAUGE.rows / KNIT_GAUGE.stitches

function aspectCorrection(mode: RenderSettings['mode']): number {
  switch (mode) {
    case 'emoji': return 0.95
    case 'pixels': return PIXELS_ASPECT
    case 'knit': return KNIT_ASPECT
    case 'lego':
    case 'perler':
    case 'stitch':
    case 'mc': return 1.0
    default: return 0.52
  }
}

export function targetDimensions(
  width: number,
  height: number,
  settings: Pick<RenderSettings, 'mode' | 'columns'>,
): Dimensions {
  const columns = Math.max(8, Math.round(settings.columns))
  const rows = Math.max(1, Math.round((height / width) * columns * aspectCorrection(settings.mode)))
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

export function createSamples(image: ImageData, width: number, height: number, settings: RenderSettings) {
  const background = hexToRgb(settings.background)
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => averageRegion(image, x, y, width, height, background)),
  )
}

// Histogram equalization on the luminance channel: build a 256-bin CDF and remap
// so the tonal range is spread evenly. The mapping is monotonic non-decreasing,
// so relative ordering of cell brightness is preserved. Applied before tone
// controls when settings.autoLevels is on.
export function equalizeLuminance(samples: Sample[][]): Sample[][] {
  const histogram = new Array(256).fill(0)
  let total = 0
  for (const row of samples) {
    for (const sample of row) {
      const bin = Math.min(255, Math.max(0, Math.round(sample.luminance * 255)))
      histogram[bin] += 1
      total += 1
    }
  }
  if (total === 0) return samples

  const cdf = new Array(256)
  let running = 0
  let cdfMin = -1
  for (let bin = 0; bin < 256; bin += 1) {
    running += histogram[bin]
    cdf[bin] = running
    if (cdfMin < 0 && histogram[bin] > 0) cdfMin = running
  }
  // A flat (single-bin) field has cdfMin === total, so the range collapses.
  // Equalizing it is undefined; the identity mapping is the honest answer.
  // Remapping to 0 (as an unguarded division would) would blacken a uniform
  // tone, which is a defect, not equalization.
  if (total - cdfMin <= 0) return samples
  const denominator = total - cdfMin
  const lookup = cdf.map((value) => clamp((value - cdfMin) / denominator))

  return samples.map((row) => row.map((sample) => {
    const bin = Math.min(255, Math.max(0, Math.round(sample.luminance * 255)))
    return { ...sample, luminance: lookup[bin] }
  }))
}

export interface SobelCell {
  magnitude: number
  angle: number
}

// Sobel gradient field over a luminance grid. magnitude is the normalized
// gradient strength (clamped to 0-1), angle is the gradient direction in radians
// from atan2(gy, gx). Border cells report zero so callers can treat them as flat.
export function sobelField(values: number[][]): SobelCell[][] {
  const height = values.length
  return values.map((row, y) => row.map((_, x): SobelCell => {
    if (x === 0 || y === 0 || y === height - 1 || x === row.length - 1) {
      return { magnitude: 0, angle: 0 }
    }
    const tl = values[y - 1][x - 1]
    const tc = values[y - 1][x]
    const tr = values[y - 1][x + 1]
    const ml = values[y][x - 1]
    const mr = values[y][x + 1]
    const bl = values[y + 1][x - 1]
    const bc = values[y + 1][x]
    const br = values[y + 1][x + 1]
    const gx = -tl + tr - 2 * ml + 2 * mr - bl + br
    const gy = -tl - 2 * tc - tr + bl + 2 * bc + br
    return {
      magnitude: clamp(Math.hypot(gx, gy) / 4),
      angle: Math.atan2(gy, gx),
    }
  }))
}

export function adjustSamples(samples: Sample[][], settings: RenderSettings) {
  const source = settings.autoLevels ? equalizeLuminance(samples) : samples
  const saturation = settings.saturation / 100
  const contrast = 1 + settings.contrast / 60
  const brightness = settings.brightness / 100
  const gamma = Math.max(0.2, settings.gamma)
  const adjusted = source.map((row) => row.map((sample) => {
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

export function makeArtwork(rows: GlyphCell[][], image: ImageData): GlyphArtwork {
  return {
    rows,
    text: rows.map((row) => row.map((cell) => cell.char).join('').replace(/ +$/u, '')).join('\n'),
    columns: rows[0]?.length ?? 0,
    rowCount: rows.length,
    sourceAspect: image.width / image.height,
  }
}

// One shared segmenter for the whole engine: constructing an Intl.Segmenter is
// not free, and graphemes() is called for every ramp lookup on every render.
const graphemeSegmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null

export function graphemes(value: string) {
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(value), ({ segment }) => segment)
  }
  return Array.from(value)
}

export function imageDataFromPixels(width: number, height: number, pixels: number[]) {
  return new ImageData(new Uint8ClampedArray(pixels), width, height)
}
