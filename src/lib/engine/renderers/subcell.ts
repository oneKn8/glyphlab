import type { Dimensions, GlyphArtwork, GlyphCell, RenderSettings, Sample } from '../types'
import { colorFromContext, createColorContext } from '../color'
import { adjustSamples, createSamples, makeArtwork } from '../sampling'
import { ditherLuminance } from '../dither'

// Quadrant 2x2 block glyphs from the Block Elements chart. Bit order:
// bit0 = top-left, bit1 = top-right, bit2 = bottom-left, bit3 = bottom-right.
const QUADRANT_CHARS = [
  ' ', // 0000 empty
  '▘', // 0001 upper left
  '▝', // 0010 upper right
  '▀', // 0011 upper half
  '▖', // 0100 lower left
  '▌', // 0101 left half
  '▞', // 0110 upper right + lower left
  '▛', // 0111 upper left + upper right + lower left
  '▗', // 1000 lower right
  '▚', // 1001 upper left + lower right
  '▐', // 1010 right half
  '▜', // 1011 upper left + upper right + lower right
  '▄', // 1100 lower half
  '▙', // 1101 upper left + lower left + lower right
  '▟', // 1110 upper right + lower left + lower right
  '█', // 1111 full
] as const

export function quadrantChar(bits: number): string {
  return QUADRANT_CHARS[bits & 0x0f]
}

// Sextant 2x3 glyph from the Symbols for Legacy Computing block (U+1FB00..U+1FB3B).
// Bit order top-to-bottom, left-to-right: bit0 = r0c0, bit1 = r0c1, bit2 = r1c0,
// bit3 = r1c1, bit4 = r2c0, bit5 = r2c1. The block omits the four patterns already
// covered by existing glyphs: empty (space), left column (U+258C left half), right
// column (U+2590 right half) and full (U+2588 full block).
export function sextantChar(bits: number): string {
  const pattern = bits & 0x3f
  if (pattern === 0) return ' '
  if (pattern === 63) return '█'
  if (pattern === 21) return '▌' // left column
  if (pattern === 42) return '▐' // right column
  let offset = pattern - 1
  if (pattern > 21) offset -= 1
  if (pattern > 42) offset -= 1
  return String.fromCodePoint(0x1fb00 + offset)
}

interface SubcellSpec {
  cols: number
  rows: number
  encode: (bits: number) => string
}

function renderSubcell(image: ImageData, settings: RenderSettings, dims: Dimensions, spec: SubcellSpec): GlyphArtwork {
  const { columns, rows } = dims
  const subWidth = columns * spec.cols
  const subHeight = rows * spec.rows
  const samples = adjustSamples(createSamples(image, subWidth, subHeight, settings), settings)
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
      let bit = 0
      for (let subY = 0; subY < spec.rows; subY += 1) {
        for (let subX = 0; subX < spec.cols; subX += 1) {
          const y = cellY * spec.rows + subY
          const x = cellX * spec.cols + subX
          const sample = samples[y][x]
          const value = values[y][x]
          if (value >= settings.threshold) bits |= 1 << bit
          luminance += value
          r += sample.r
          g += sample.g
          b += sample.b
          bit += 1
        }
      }
      const count = spec.cols * spec.rows
      const mean: Sample = { r: r / count, g: g / count, b: b / count, a: 255, luminance: luminance / count }
      outputRow.push({
        char: spec.encode(bits),
        color: colorFromContext(mean, colorContext),
        luminance: mean.luminance,
      })
    }
    outputRows.push(outputRow)
  }
  return makeArtwork(outputRows, image)
}

export function renderQuadrant(image: ImageData, settings: RenderSettings, dims: Dimensions): GlyphArtwork {
  return renderSubcell(image, settings, dims, { cols: 2, rows: 2, encode: quadrantChar })
}

export function renderSextant(image: ImageData, settings: RenderSettings, dims: Dimensions): GlyphArtwork {
  return renderSubcell(image, settings, dims, { cols: 2, rows: 3, encode: sextantChar })
}

export function renderSubcellMode(image: ImageData, settings: RenderSettings, dims: Dimensions): GlyphArtwork {
  return settings.subcell === '2x3'
    ? renderSextant(image, settings, dims)
    : renderQuadrant(image, settings, dims)
}
