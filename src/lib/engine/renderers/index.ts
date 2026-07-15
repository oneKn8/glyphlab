import type { Dimensions, GlyphArtwork, GlyphMode, RenderSettings } from '../types'
import { targetDimensions } from '../sampling'
import { renderDensity, getRamp } from './density'
import { renderBraille } from './braille'
import { renderEmoji } from './emoji'
import { renderContour } from './contour'
import { renderHalftone } from './halftone'
import { renderSubcellMode } from './subcell'
import { buildGlyphAtlas, renderStructural } from './structural'

export type Renderer = (image: ImageData, settings: RenderSettings, dims: Dimensions) => GlyphArtwork

export const RENDERERS: Record<GlyphMode, Renderer> = {
  ascii: renderDensity,
  blocks: renderDensity,
  custom: renderDensity,
  illusion: renderDensity,
  contour: renderContour,
  halftone: renderHalftone,
  braille: renderBraille,
  emoji: renderEmoji,
}

// Structure mapping needs a rasterized glyph atlas, which requires a browser
// canvas. buildGlyphAtlas caches per charset internally; here we only guard the
// DOM dependency so non-DOM contexts (Node tests, unsupported browsers) fall
// back to density mapping instead of throwing.
function tryRenderStructural(image: ImageData, settings: RenderSettings): GlyphArtwork | null {
  try {
    const atlas = buildGlyphAtlas(getRamp(settings))
    return renderStructural(image, settings, atlas)
  } catch {
    return null
  }
}

export function renderGlyphs(image: ImageData, settings: RenderSettings): GlyphArtwork {
  const dims = targetDimensions(image.width, image.height, settings)
  if (settings.mode === 'blocks' && settings.subcell !== '1x1') {
    return renderSubcellMode(image, settings, dims)
  }
  if ((settings.mode === 'ascii' || settings.mode === 'custom') && settings.mapping === 'structure') {
    const structural = tryRenderStructural(image, settings)
    if (structural) return structural
  }
  return RENDERERS[settings.mode](image, settings, dims)
}
