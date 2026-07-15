import type { Dimensions, GlyphArtwork, GlyphCell, RenderSettings } from '../types'
import { cellColor } from '../color'
import { adjustSamples, createSamples, graphemes, makeArtwork } from '../sampling'
import { ditherLuminance } from '../dither'

const ASCII_RAMP = ' .,:;irsXA253hMHGS#9B&@'
const BLOCK_RAMP = ' ░▒▓█'
const ILLUSION_RAMP = '  ·:+x#█'

export function getRamp(settings: RenderSettings) {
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

export function renderDensity(image: ImageData, settings: RenderSettings, dims: Dimensions): GlyphArtwork {
  const { columns, rows } = dims
  const samples = adjustSamples(createSamples(image, columns, rows, settings), settings)
  const ramp = getRamp(settings)
  const values = ditherLuminance(samples, settings, ramp.length)
  const outputRows = samples.map((row, y) => row.map((sample, x): GlyphCell => {
    const value = values[y][x]
    const index = Math.min(ramp.length - 1, Math.floor(value * ramp.length))
    return {
      char: ramp[index],
      color: cellColor({ ...sample, luminance: value }, settings),
      luminance: value,
    }
  }))
  return makeArtwork(outputRows, image)
}
