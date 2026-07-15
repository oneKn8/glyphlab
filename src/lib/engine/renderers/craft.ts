import type { CraftColorCount, CraftId, CraftReport, GlyphArtwork, GlyphCell, RenderSettings } from '../types'
import type { CellPainter } from '../../raster'
import {
  cssRgb,
  hexToRgb,
  mixColor,
  nearestInPalette,
  perceivedLuminance,
  toPaletteEntry,
  type PaletteEntry,
  type Rgb,
} from '../color'
import { adjustSamples, createSamples, makeArtwork, targetDimensions } from '../sampling'
import { CRAFT_PALETTES, KNIT_GAUGE, type CraftPaletteColor } from '../craft-palettes'

// Re-exported so the craft renderer module satisfies the shared contract as the
// single import surface (types live in ../types to avoid an import cycle with
// GlyphArtwork, which references CraftReport).
export type { CraftId, CraftColorCount, CraftReport } from '../types'
export { CRAFT_IDS } from '../types'

// Full-block cell for craft renders: each cell is a solid physical piece, colored
// with the matched palette hex. Background stays unset - craft previews render on
// canvas through a per-craft cell painter, not the DOM span grid.
const CRAFT_CHAR = '█'

// A palette entry carrying its craft metadata alongside cached OKLab coords, so a
// nearest-color lookup returns the name/code/hex directly (same pattern as the
// emoji renderer's EmojiEntry).
interface CraftEntry extends PaletteEntry {
  name: string
  code: string
  hex: string
}

function buildEntries(colors: CraftPaletteColor[]): CraftEntry[] {
  return colors.map((color) => {
    const { r, g, b } = hexToRgb(color.hex)
    return { name: color.name, code: color.code, hex: color.hex, ...toPaletteEntry(r, g, b) }
  })
}

// OKLab-indexed palettes, built once at module load so every render reuses the
// cached lab coordinates instead of re-running the cube-root conversion.
const CRAFT_PALETTE_ENTRIES: Record<CraftId, CraftEntry[]> = {
  lego: buildEntries(CRAFT_PALETTES.lego.colors),
  perler: buildEntries(CRAFT_PALETTES.perler.colors),
  stitch: buildEntries(CRAFT_PALETTES.stitch.colors),
  knit: buildEntries(CRAFT_PALETTES.knit.colors),
  mc: buildEntries(CRAFT_PALETTES.mc.colors),
}

// A Minecraft block is one cubic metre.
const MC_BLOCK_MM = 1000

// Drawn cell width/height per craft. Studs, beads, blocks and full crosses are
// square; a knit stitch is wider than tall by the gauge ratio (rows/stitches).
// This is the value the rasterizer honors via GlyphArtwork.cellAspect and the
// same ratio sampling uses to size the grid, so preview, chart and physical size
// all agree.
const KNIT_CELL_ASPECT = KNIT_GAUGE.rows / KNIT_GAUGE.stitches
function cellAspectFor(craft: CraftId): number {
  return craft === 'knit' ? KNIT_CELL_ASPECT : 1.0
}

function craftPhysical(
  craft: CraftId,
  columns: number,
  rows: number,
  aidaCount: number,
): CraftReport['physical'] {
  const cm = (mm: number) => (mm / 10).toFixed(1)
  const inch = (mm: number) => (mm / 25.4).toFixed(2)
  switch (craft) {
    case 'lego':
    case 'perler': {
      const meta = CRAFT_PALETTES[craft]
      const cellMm = meta.cellMm ?? 0
      const widthMm = columns * cellMm
      const heightMm = rows * cellMm
      return {
        widthMm,
        heightMm,
        label: `${columns} x ${rows} ${meta.unit} - ${cm(widthMm)} x ${cm(heightMm)} cm`,
      }
    }
    case 'stitch': {
      const count = aidaCount > 0 ? aidaCount : 14
      const widthMm = (columns / count) * 25.4
      const heightMm = (rows / count) * 25.4
      return {
        widthMm,
        heightMm,
        label: `${inch(widthMm)} x ${inch(heightMm)} in (${cm(widthMm)} x ${cm(heightMm)} cm) at ${count}-count aida`,
      }
    }
    case 'knit': {
      const widthMm = (columns / KNIT_GAUGE.stitches) * 100
      const heightMm = (rows / KNIT_GAUGE.rows) * 100
      return {
        widthMm,
        heightMm,
        label: `${columns} x ${rows} sts - ${cm(widthMm)} x ${cm(heightMm)} cm at ${KNIT_GAUGE.stitches} sts x ${KNIT_GAUGE.rows} rows / 10 cm`,
      }
    }
    case 'mc': {
      const widthMm = columns * MC_BLOCK_MM
      const heightMm = rows * MC_BLOCK_MM
      return { widthMm, heightMm, label: `${columns} x ${rows} blocks` }
    }
  }
}

// Quantize each sampled cell to the craft's physical palette by OKLab distance,
// tallying a bill of materials as it goes. Tone controls are honored through the
// shared adjustSamples stage; the craft grid aspect (square for most, the knit
// gauge ratio for knit) comes from targetDimensions keyed on the craft id, and
// the matching drawn cell aspect is carried on the artwork for the rasterizer.
export function renderCraft(image: ImageData, settings: RenderSettings, craft: CraftId): GlyphArtwork {
  const dims = targetDimensions(image.width, image.height, { mode: craft, columns: settings.columns })
  const { columns, rows } = dims
  const samples = adjustSamples(createSamples(image, columns, rows, settings), settings)
  const palette = CRAFT_PALETTE_ENTRIES[craft]

  // Insertion-ordered tally keyed by the craft's real code. A stable sort later
  // turns it into the descending bill of materials.
  const tally = new Map<string, CraftColorCount>()
  const outputRows = samples.map((row) => row.map((sample): GlyphCell => {
    const entry = nearestInPalette({ r: sample.r, g: sample.g, b: sample.b }, palette)
    const existing = tally.get(entry.code)
    if (existing) existing.count += 1
    else tally.set(entry.code, { name: entry.name, code: entry.code, hex: entry.hex, count: 1 })
    // Store the QUANTIZED color's luminance, not the source sample's. The
    // fidelity meter correlates this against a fresh source sample, so a palette
    // that reproduces the tone well scores high and one that cannot (a saturated
    // photo forced into 26 yarn shades) honestly scores below 100 instead of a
    // structural 100 for every non-inverted craft render.
    return { char: CRAFT_CHAR, color: entry.hex, luminance: perceivedLuminance(entry.r, entry.g, entry.b) }
  }))

  const counts = Array.from(tally.values()).sort((a, b) => b.count - a.count)
  const artwork = makeArtwork(outputRows, image)
  artwork.cellAspect = cellAspectFor(craft)
  artwork.craft = {
    craft,
    columns,
    rows,
    totalCells: columns * rows,
    counts,
    physical: craftPhysical(craft, columns, rows, settings.aidaCount),
  }
  return artwork
}

// --- canvas cell painters -------------------------------------------------
// Each craft draws its physical piece instead of a glyph. Painters are pure
// canvas-2d calls (no DOM lookups), so they run against any 2d context - real or
// a duck-typed recording context in tests. cell.color is always a hex string for
// craft renders, so the shade helpers below can parse it.

const TAU = Math.PI * 2
const WHITE: Rgb = { r: 255, g: 255, b: 255 }
const BLACK: Rgb = { r: 0, g: 0, b: 0 }
// Aida cloth backing tone shown between cross-stitch legs.
const STITCH_CLOTH = '#efe7d6'

function shade(hex: string, amount: number, target: Rgb): string {
  const mixed = mixColor(hexToRgb(hex), target, amount)
  return cssRgb(mixed.r, mixed.g, mixed.b)
}
const lighten = (hex: string, amount: number) => shade(hex, amount, WHITE)
const darken = (hex: string, amount: number) => shade(hex, amount, BLACK)

// LEGO: flat plate + a centered stud with a top-left highlight arc.
const legoPainter: CellPainter = (ctx, cell, x, y, w, h) => {
  ctx.fillStyle = cell.color
  ctx.fillRect(x, y, w, h)
  const cx = x + w / 2
  const cy = y + h / 2
  const r = Math.min(w, h) * 0.3
  ctx.fillStyle = lighten(cell.color, 0.12)
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = lighten(cell.color, 0.42)
  ctx.lineWidth = Math.max(1, r * 0.22)
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.78, Math.PI * 1.05, Math.PI * 1.6)
  ctx.stroke()
}

// Perler / Hama: a bead donut - filled ring with a darker punched hole - plus a
// small top-left sheen. No cell fill, so the canvas backing shows in the gaps.
const perlerPainter: CellPainter = (ctx, cell, x, y, w, h) => {
  const cx = x + w / 2
  const cy = y + h / 2
  const r = Math.min(w, h) * 0.42
  ctx.fillStyle = cell.color
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, TAU)
  ctx.fill()
  ctx.fillStyle = darken(cell.color, 0.5)
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.4, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = lighten(cell.color, 0.35)
  ctx.lineWidth = Math.max(1, r * 0.14)
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.82, Math.PI * 1.05, Math.PI * 1.55)
  ctx.stroke()
}

// Cross-stitch: two crossing legs (an X) in the floss color over aida cloth.
const stitchPainter: CellPainter = (ctx, cell, x, y, w, h) => {
  ctx.fillStyle = STITCH_CLOTH
  ctx.fillRect(x, y, w, h)
  const pad = Math.min(w, h) * 0.2
  ctx.strokeStyle = cell.color
  ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.22)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x + pad, y + pad)
  ctx.lineTo(x + w - pad, y + h - pad)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x + w - pad, y + pad)
  ctx.lineTo(x + pad, y + h - pad)
  ctx.stroke()
}

// Knitting: a filled V chevron (a knit stitch) over a slightly darker gap tone.
const knitPainter: CellPainter = (ctx, cell, x, y, w, h) => {
  ctx.fillStyle = darken(cell.color, 0.2)
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = cell.color
  const inset = w * 0.14
  ctx.beginPath()
  ctx.moveTo(x + inset, y + h * 0.14)
  ctx.lineTo(x + w / 2, y + h * 0.62)
  ctx.lineTo(x + w - inset, y + h * 0.14)
  ctx.lineTo(x + w - inset, y + h * 0.42)
  ctx.lineTo(x + w / 2, y + h * 0.9)
  ctx.lineTo(x + inset, y + h * 0.42)
  ctx.closePath()
  ctx.fill()
}

// Minecraft: a flat block with a light top-left bevel and a darker bottom-right
// edge, reading as a shaded cube face.
const mcPainter: CellPainter = (ctx, cell, x, y, w, h) => {
  ctx.fillStyle = cell.color
  ctx.fillRect(x, y, w, h)
  const t = Math.max(1, Math.min(w, h) * 0.16)
  ctx.fillStyle = lighten(cell.color, 0.14)
  ctx.fillRect(x, y, w, t)
  ctx.fillRect(x, y, t, h)
  ctx.fillStyle = darken(cell.color, 0.24)
  ctx.fillRect(x, y + h - t, w, t)
  ctx.fillRect(x + w - t, y, t, h)
}

const CRAFT_PAINTERS: Record<CraftId, CellPainter> = {
  lego: legoPainter,
  perler: perlerPainter,
  stitch: stitchPainter,
  knit: knitPainter,
  mc: mcPainter,
}

export function craftPainter(craft: CraftId): CellPainter {
  return CRAFT_PAINTERS[craft]
}
