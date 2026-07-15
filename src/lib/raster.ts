import type { GlyphArtwork } from './glyph-engine'

// The single canvas rasterizer shared by PNG export, the live/animation
// preview, and motion recording. Metrics match the original renderArtworkCanvas
// exactly so exports stay byte-comparable across the delegation.

export interface RasterOptions {
  // null paints nothing (transparent PNG / compositing); a CSS colour fills.
  background: string | null
  scale?: number
}

export interface RasterMetrics {
  width: number
  height: number
  fontSize: number
  cellWidth: number
  lineHeight: number
  padding: number
}

// Canonical monospace cell geometry. Every surface that lays glyphs out
// synthetically (canvas raster, SVG export, HTML export, DOM preview sizing)
// must derive from these two ratios so they cannot drift apart.
export const GLYPH_CELL_ASPECT = 0.62
export const GLYPH_LINE_HEIGHT = 1.12

// Pure geometry for an artwork at a given scale. Testable without a canvas.
export function artworkMetrics(artwork: GlyphArtwork, scale = 2): RasterMetrics {
  const fontSize = 14 * scale
  const cellWidth = fontSize * GLYPH_CELL_ASPECT
  const lineHeight = fontSize * GLYPH_LINE_HEIGHT
  const padding = fontSize
  return {
    fontSize,
    cellWidth,
    lineHeight,
    padding,
    width: Math.ceil(artwork.columns * cellWidth + padding * 2),
    height: Math.ceil(artwork.rowCount * lineHeight + padding * 2),
  }
}

// Resize `ctx.canvas` to the artwork and paint every cell. Resizing clears and
// resets the context state, so font and baseline are configured afterwards.
export function drawArtworkToCanvas(artwork: GlyphArtwork, ctx: CanvasRenderingContext2D, options: RasterOptions) {
  const metrics = artworkMetrics(artwork, options.scale ?? 2)
  const canvas = ctx.canvas
  canvas.width = metrics.width
  canvas.height = metrics.height

  if (options.background === null) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  } else {
    ctx.fillStyle = options.background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  ctx.font = `${metrics.fontSize}px "IBM Plex Mono", "Apple Color Emoji", monospace`
  ctx.textBaseline = 'top'
  for (let rowIndex = 0; rowIndex < artwork.rows.length; rowIndex += 1) {
    const row = artwork.rows[rowIndex]
    for (let columnIndex = 0; columnIndex < row.length; columnIndex += 1) {
      const cell = row[columnIndex]
      ctx.fillStyle = cell.color
      ctx.fillText(cell.char, metrics.padding + columnIndex * metrics.cellWidth, metrics.padding + rowIndex * metrics.lineHeight)
    }
  }
}
