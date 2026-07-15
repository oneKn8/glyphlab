import type { Dimensions, GlyphArtwork, GlyphCell, RenderSettings, Sample } from './types'
import { clamp, hexToRgb, perceivedLuminance } from './color'

export function targetDimensions(
  width: number,
  height: number,
  settings: Pick<RenderSettings, 'mode' | 'columns'>,
): Dimensions {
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

export function createSamples(image: ImageData, width: number, height: number, settings: RenderSettings) {
  const background = hexToRgb(settings.background)
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => averageRegion(image, x, y, width, height, background)),
  )
}

export function adjustSamples(samples: Sample[][], settings: RenderSettings) {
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

export function makeArtwork(rows: GlyphCell[][], image: ImageData): GlyphArtwork {
  return {
    rows,
    text: rows.map((row) => row.map((cell) => cell.char).join('').replace(/ +$/u, '')).join('\n'),
    columns: rows[0]?.length ?? 0,
    rowCount: rows.length,
    sourceAspect: image.width / image.height,
  }
}

export function graphemes(value: string) {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    return Array.from(segmenter.segment(value), ({ segment }) => segment)
  }
  return Array.from(value)
}

export function imageDataFromPixels(width: number, height: number, pixels: number[]) {
  return new ImageData(new Uint8ClampedArray(pixels), width, height)
}
