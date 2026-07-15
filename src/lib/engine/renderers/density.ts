import type { Dimensions, GlyphArtwork, GlyphCell, RenderSettings } from '../types'
import { colorFromContext, createColorContext } from '../color'
import { adjustSamples, createSamples, graphemes, makeArtwork } from '../sampling'
import { ditherLuminance } from '../dither'

const ASCII_RAMP = ' .,:;irsXA253hMHGS#9B&@'
const BLOCK_RAMP = ' ░▒▓█'
const ILLUSION_RAMP = '  ·:+x#█'

// The constant ramps never change, so segment them once at module load rather
// than re-splitting graphemes on every render. Only the custom ramp is dynamic.
const ASCII_RAMP_GLYPHS = graphemes(ASCII_RAMP)
const BLOCK_RAMP_GLYPHS = graphemes(BLOCK_RAMP)
const ILLUSION_RAMP_GLYPHS = graphemes(ILLUSION_RAMP)

export function getRamp(settings: RenderSettings) {
  switch (settings.mode) {
    case 'blocks': return BLOCK_RAMP_GLYPHS
    case 'custom': {
      const ramp = graphemes(settings.customRamp)
      return ramp.length > 1 ? ramp : graphemes(' ' + settings.customRamp)
    }
    case 'illusion': return ILLUSION_RAMP_GLYPHS
    default: return ASCII_RAMP_GLYPHS
  }
}

export function renderDensity(image: ImageData, settings: RenderSettings, dims: Dimensions): GlyphArtwork {
  const { columns, rows } = dims
  const samples = adjustSamples(createSamples(image, columns, rows, settings), settings)
  const ramp = getRamp(settings)
  const values = ditherLuminance(samples, settings, ramp.length)
  const colorContext = createColorContext(settings)
  const outputRows = samples.map((row, y) => row.map((sample, x): GlyphCell => {
    const value = values[y][x]
    const index = Math.min(ramp.length - 1, Math.floor(value * ramp.length))
    return {
      char: ramp[index],
      color: colorFromContext({ ...sample, luminance: value }, colorContext),
      luminance: value,
    }
  }))
  return makeArtwork(outputRows, image)
}
