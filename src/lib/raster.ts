import type { GlyphArtwork, GlyphCell } from './glyph-engine'

// The single canvas rasterizer shared by PNG export, the live/animation
// preview, and motion recording. Metrics match the original renderArtworkCanvas
// exactly so exports stay byte-comparable across the delegation.

// A cell painter replaces the default glyph draw for a single cell. It receives
// the cell, its top-left pixel origin, and the cell box so craft renderers can
// draw shapes (studs, beads, blocks) instead of text. The cell background fill,
// when present, is applied by the rasterizer before the painter runs.
export type CellPainter = (
  ctx: CanvasRenderingContext2D,
  cell: GlyphCell,
  x: number,
  y: number,
  cellWidth: number,
  lineHeight: number,
) => void

export interface RasterOptions {
  // null paints nothing (transparent PNG / compositing); a CSS colour fills.
  background: string | null
  scale?: number
  // When set, replaces the default fillText for every cell (background fill,
  // if any, still applies first).
  cellPainter?: CellPainter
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
  const lineHeight = fontSize * GLYPH_LINE_HEIGHT
  // An artwork may carry an explicit cell aspect (craft studs/beads are square,
  // knit stitches follow the gauge). When set, the cell width derives from the
  // line height so a square cellAspect draws a square cell; lineHeight always
  // comes from fontSize so overall scale stays stable across modes. Absent, the
  // default monospace glyph width is used, byte-identical to the original.
  const cellWidth = artwork.cellAspect !== undefined
    ? lineHeight * artwork.cellAspect
    : fontSize * GLYPH_CELL_ASPECT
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
      const x = metrics.padding + columnIndex * metrics.cellWidth
      const y = metrics.padding + rowIndex * metrics.lineHeight
      if (cell.background) {
        ctx.fillStyle = cell.background
        ctx.fillRect(x, y, metrics.cellWidth, metrics.lineHeight)
      }
      if (options.cellPainter) {
        options.cellPainter(ctx, cell, x, y, metrics.cellWidth, metrics.lineHeight)
      } else {
        ctx.fillStyle = cell.color
        ctx.fillText(cell.char, x, y)
      }
    }
  }
}
