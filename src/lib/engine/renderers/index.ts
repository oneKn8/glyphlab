import type { Dimensions, GlyphArtwork, GlyphMode, RenderSettings } from '../types'
import { targetDimensions } from '../sampling'
import { renderDensity } from './density'
import { renderBraille } from './braille'
import { renderEmoji } from './emoji'

export type Renderer = (image: ImageData, settings: RenderSettings, dims: Dimensions) => GlyphArtwork

export const RENDERERS: Record<GlyphMode, Renderer> = {
  ascii: renderDensity,
  blocks: renderDensity,
  custom: renderDensity,
  illusion: renderDensity,
  braille: renderBraille,
  emoji: renderEmoji,
}

export function renderGlyphs(image: ImageData, settings: RenderSettings): GlyphArtwork {
  const dims = targetDimensions(image.width, image.height, settings)
  return RENDERERS[settings.mode](image, settings, dims)
}
