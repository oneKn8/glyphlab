import type { Dimensions, GlyphArtwork, GlyphCell, RenderSettings, Sample } from '../types'
import { adjustSamples, createSamples, makeArtwork } from '../sampling'
import { ditherLuminance } from '../dither'
import { getRamp } from './density'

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

export function renderEmoji(image: ImageData, settings: RenderSettings, dims: Dimensions): GlyphArtwork {
  const { columns, rows } = dims
  const samples = adjustSamples(createSamples(image, columns, rows, settings), settings)
  const values = ditherLuminance(samples, settings, getRamp(settings).length)
  const outputRows = samples.map((row, y) => row.map((sample, x): GlyphCell => ({
    char: nearestEmoji(sample),
    color: '#ffffff',
    luminance: values[y][x],
  })))
  return makeArtwork(outputRows, image)
}
