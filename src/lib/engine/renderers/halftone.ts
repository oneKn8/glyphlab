import type { Dimensions, GlyphArtwork, GlyphCell, RenderSettings } from '../types'
import { colorFromContext, createColorContext } from '../color'
import { adjustSamples, createSamples, makeArtwork } from '../sampling'

// Classic 8x8 clustered-dot (45-degree screen) ordered matrix, values 0..63.
// Growth spirals out from paired centers, so thresholded cells form print-style
// dots that swell with darkness.
const CLUSTER_8 = [
  [24, 10, 12, 26, 35, 47, 49, 37],
  [8, 0, 2, 14, 45, 59, 61, 51],
  [22, 6, 4, 16, 43, 57, 63, 53],
  [28, 20, 18, 30, 33, 41, 55, 39],
  [34, 46, 48, 38, 25, 11, 13, 27],
  [44, 58, 60, 50, 9, 1, 3, 15],
  [42, 56, 62, 52, 23, 7, 5, 17],
  [32, 40, 54, 36, 29, 21, 19, 31],
]

// Dot-size ramp from empty to full coverage.
const HALFTONE_RAMP = [' ', '·', '•', '●', '█']

export function renderHalftone(image: ImageData, settings: RenderSettings, dims: Dimensions): GlyphArtwork {
  const { columns, rows } = dims
  const samples = adjustSamples(createSamples(image, columns, rows, settings), settings)
  const levels = HALFTONE_RAMP.length
  const maxIndex = levels - 1
  const colorContext = createColorContext(settings)

  const outputRows = samples.map((row, y) => row.map((sample, x): GlyphCell => {
    // Multi-level ordered dithering: the clustered matrix decides the fractional
    // step, so endpoints stay exact (0 -> space, 1 -> full block).
    const threshold = (CLUSTER_8[y % 8][x % 8] + 0.5) / 64
    const scaled = sample.luminance * maxIndex
    const base = Math.floor(scaled)
    const frac = scaled - base
    const index = Math.min(maxIndex, frac > threshold ? base + 1 : base)
    return {
      char: HALFTONE_RAMP[index],
      color: colorFromContext(sample, colorContext),
      luminance: sample.luminance,
    }
  }))
  return makeArtwork(outputRows, image)
}
