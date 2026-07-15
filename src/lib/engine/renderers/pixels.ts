import type { Dimensions, GlyphArtwork, GlyphCell, RenderSettings } from '../types'
import { cssRgb, hexToRgb, mixColor, nearestInPalette, resolvePalette } from '../color'
import { adjustSamples, createSamples, makeArtwork } from '../sampling'
import { ditherLuminance } from '../dither'

// Terminal half-block technique: one output cell is U+2580 (upper half block)
// drawn in the top pixel's color over a cell background of the bottom pixel's
// color. Two stacked pixels per character row doubles vertical resolution and
// yields true full-color terminal images once the ANSI exporter emits 48;2.
const UPPER_HALF_BLOCK = '▀'

export function renderPixels(image: ImageData, settings: RenderSettings, dims: Dimensions): GlyphArtwork {
  const { columns, rows } = dims
  const sampleRows = rows * 2
  const samples = adjustSamples(createSamples(image, columns, sampleRows, settings), settings)

  // Dither feeds only the mono (binary) mapping; source/palette/duotone read the
  // continuous adjusted RGB/luminance directly and ignore the dither setting.
  const mono = settings.colorMode === 'mono'
  const values = mono ? ditherLuminance(samples, settings, 2) : null
  const palette = settings.colorMode === 'palette' ? resolvePalette(settings.palette) : null
  const duotoneBackground = hexToRgb(settings.background)
  const duotoneForeground = hexToRgb(settings.foreground)

  const colorAt = (y: number, x: number): string => {
    const sample = samples[y][x]
    switch (settings.colorMode) {
      case 'source':
        return cssRgb(sample.r, sample.g, sample.b)
      case 'palette': {
        const entry = nearestInPalette({ r: sample.r, g: sample.g, b: sample.b }, palette!)
        return cssRgb(entry.r, entry.g, entry.b)
      }
      case 'duotone': {
        const mixed = mixColor(duotoneBackground, duotoneForeground, sample.luminance)
        return cssRgb(mixed.r, mixed.g, mixed.b)
      }
      default:
        // mono: binary threshold at 0.5 against the dithered luminance grid.
        return values![y][x] >= 0.5 ? settings.foreground : settings.background
    }
  }

  const outputRows: GlyphCell[][] = []
  for (let cellY = 0; cellY < rows; cellY += 1) {
    const topY = cellY * 2
    const bottomY = cellY * 2 + 1
    const outputRow: GlyphCell[] = []
    for (let x = 0; x < columns; x += 1) {
      outputRow.push({
        char: UPPER_HALF_BLOCK,
        color: colorAt(topY, x),
        background: colorAt(bottomY, x),
        luminance: samples[topY][x].luminance,
      })
    }
    outputRows.push(outputRow)
  }
  return makeArtwork(outputRows, image)
}
