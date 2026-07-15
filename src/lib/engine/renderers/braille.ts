import type { Dimensions, GlyphArtwork, GlyphCell, RenderSettings } from '../types'
import { colorFromContext, createColorContext } from '../color'
import { adjustSamples, createSamples, makeArtwork } from '../sampling'
import { ditherLuminance } from '../dither'

const DOT_BITS = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
]

export function renderBraille(image: ImageData, settings: RenderSettings, dims: Dimensions): GlyphArtwork {
  const { columns, rows } = dims
  const samples = adjustSamples(createSamples(image, columns * 2, rows * 4, settings), settings)
  const values = ditherLuminance(samples, settings, 2)
  const colorContext = createColorContext(settings)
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
          if (value >= settings.threshold) bits |= DOT_BITS[dotY][dotX]
          luminance += value
          r += sample.r
          g += sample.g
          b += sample.b
        }
      }
      const sample = { r: r / 8, g: g / 8, b: b / 8, a: 255, luminance: luminance / 8 }
      outputRow.push({
        char: String.fromCodePoint(0x2800 + bits),
        color: colorFromContext(sample, colorContext),
        luminance: sample.luminance,
      })
    }
    outputRows.push(outputRow)
  }
  return makeArtwork(outputRows, image)
}
