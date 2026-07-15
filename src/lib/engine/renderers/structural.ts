import type { GlyphArtwork, GlyphCell, RenderSettings } from '../types'
import { colorFromContext, createColorContext } from '../color'
import { adjustSamples, createSamples, makeArtwork, targetDimensions } from '../sampling'

// Structure-aware glyph matching. Each glyph is rasterized once into a small
// normalized ink-coverage grid (the atlas); each output cell is sampled at the
// same subgrid resolution and matched to the glyph whose coverage pattern is
// closest under a center-weighted MSE plus a mean-density prior.
//
// Coverage convention: an inked subcell counts as high coverage. Under the
// studio's light-on-dark theme an inked subcell renders as the light
// foreground, so high coverage == high rendered luminance. Matching therefore
// compares the source cell's adjusted luminance directly against glyph
// coverage: bright source regions resolve to dense glyphs, exactly as the
// density ramp does. This keeps structure mapping a positive-polarity sibling
// of density mapping rather than an inverted image.

export interface GlyphAtlas {
  chars: string[]
  cellWidth: number
  cellHeight: number
  // Row-major normalized coverage per glyph, length cellWidth*cellHeight, [0,1].
  grids: number[][]
  // Mean normalized coverage per glyph, used as the density prior when matching.
  means: number[]
  fontKey: string
}

const DEFAULT_CELL_WIDTH = 6
const DEFAULT_CELL_HEIGHT = 12
const DEFAULT_FONT = "'IBM Plex Mono', ui-monospace, monospace"
const SUPERSAMPLE = 3

// Weight of the mean-coverage prior relative to the per-subcell shape term. The
// shape term dominates so real structure is recovered; the prior only breaks
// near-ties so flat regions resolve to a density-appropriate glyph instead of a
// coincidentally-correlated shape.
const MEAN_WEIGHT = 0.35

// Center-emphasis falloff from the cell center (weight 1) to the farthest
// corner (weight 1 - CENTER_FALLOFF).
const CENTER_FALLOFF = 0.6

// Center-weight grids depend only on the cell dimensions, which take a handful
// of distinct values across a session, so memoize by dimension. The returned
// array is treated as read-only by every caller.
const centerWeightCache = new Map<string, number[]>()

function centerWeights(width: number, height: number): number[] {
  const key = `${width}x${height}`
  const cached = centerWeightCache.get(key)
  if (cached) return cached
  const cx = (width - 1) / 2
  const cy = (height - 1) / 2
  const norm = Math.hypot(cx, cy) || 1
  const weights = new Array<number>(width * height)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const distance = Math.hypot(x - cx, y - cy) / norm
      weights[y * width + x] = 1 - CENTER_FALLOFF * distance
    }
  }
  centerWeightCache.set(key, weights)
  return weights
}

// Rescale raw per-glyph coverage so the atlas spans [0,1]. A single affine shift
// of every coverage value (a lighter or heavier font, or antialiasing that never
// reaches full ink) cancels out here, so matching is invariant to overall font
// darkness. Pure: safe to unit-test without a DOM.
export function normalizeGlyphAtlas(
  chars: string[],
  rawGrids: number[][],
  cellWidth: number,
  cellHeight: number,
  fontKey: string,
): GlyphAtlas {
  let min = Infinity
  let max = -Infinity
  for (const grid of rawGrids) {
    for (const value of grid) {
      if (value < min) min = value
      if (value > max) max = value
    }
  }
  const span = max - min
  const scaled = span > 1e-6
  const grids = rawGrids.map((grid) => grid.map((value) => (scaled ? (value - min) / span : 0)))
  const means = grids.map((grid) => (grid.length
    ? grid.reduce((sum, value) => sum + value, 0) / grid.length
    : 0))
  return { chars, cellWidth, cellHeight, grids, means, fontKey }
}

// Pure matching core. Given a decoded image, tone settings, and an atlas, sample
// every output cell at the atlas subgrid resolution, apply the shared tone
// adjustments, and pick the glyph minimizing center-weighted MSE against each
// atlas grid plus a mean-density prior. No DOM access.
export function renderStructural(
  image: ImageData,
  settings: RenderSettings,
  atlas: GlyphAtlas,
): GlyphArtwork {
  if (atlas.chars.length === 0) throw new Error('renderStructural requires a non-empty atlas')
  const { columns, rows } = targetDimensions(image.width, image.height, settings)
  const w = atlas.cellWidth
  const h = atlas.cellHeight
  const subgrid = w * h
  const samples = adjustSamples(createSamples(image, columns * w, rows * h, settings), settings)
  const weights = centerWeights(w, h)
  let weightSum = 0
  for (const weight of weights) weightSum += weight
  const safeWeightSum = weightSum || 1

  const colorContext = createColorContext(settings)
  const cell = new Array<number>(subgrid)
  const outputRows: GlyphCell[][] = []
  for (let cy = 0; cy < rows; cy += 1) {
    const outputRow: GlyphCell[] = []
    for (let cx = 0; cx < columns; cx += 1) {
      let sumR = 0
      let sumG = 0
      let sumB = 0
      let sumA = 0
      let sumL = 0
      for (let sy = 0; sy < h; sy += 1) {
        const row = samples[cy * h + sy]
        for (let sx = 0; sx < w; sx += 1) {
          const sample = row[cx * w + sx]
          cell[sy * w + sx] = sample.luminance
          sumR += sample.r
          sumG += sample.g
          sumB += sample.b
          sumA += sample.a
          sumL += sample.luminance
        }
      }
      const meanLuminance = sumL / subgrid

      let bestIndex = 0
      let bestCost = Infinity
      for (let k = 0; k < atlas.grids.length; k += 1) {
        const grid = atlas.grids[k]
        let error = 0
        for (let i = 0; i < subgrid; i += 1) {
          const delta = cell[i] - grid[i]
          error += weights[i] * delta * delta
        }
        const shapeCost = error / safeWeightSum
        const meanDelta = meanLuminance - atlas.means[k]
        const cost = shapeCost + MEAN_WEIGHT * meanDelta * meanDelta
        if (cost < bestCost) {
          bestCost = cost
          bestIndex = k
        }
      }

      const sample = {
        r: sumR / subgrid,
        g: sumG / subgrid,
        b: sumB / subgrid,
        a: sumA / subgrid,
        luminance: meanLuminance,
      }
      outputRow.push({
        char: atlas.chars[bestIndex],
        color: colorFromContext(sample, colorContext),
        luminance: meanLuminance,
      })
    }
    outputRows.push(outputRow)
  }
  return makeArtwork(outputRows, image)
}

type Canvas2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

function get2dContext(width: number, height: number): Canvas2D {
  if (typeof OffscreenCanvas !== 'undefined') {
    const context = new OffscreenCanvas(width, height).getContext('2d') as OffscreenCanvasRenderingContext2D | null
    if (context) return context
  }
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (context) return context
  }
  throw new Error('buildGlyphAtlas requires a browser canvas context')
}

function rasterizeCoverage(char: string, cellWidth: number, cellHeight: number, font: string): number[] {
  const pixelWidth = cellWidth * SUPERSAMPLE
  const pixelHeight = cellHeight * SUPERSAMPLE
  const context = get2dContext(pixelWidth, pixelHeight)
  context.clearRect(0, 0, pixelWidth, pixelHeight)
  context.fillStyle = '#ffffff'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.font = `${Math.round(pixelHeight * 0.92)}px ${font}`
  context.fillText(char, pixelWidth / 2, pixelHeight / 2)
  const data = context.getImageData(0, 0, pixelWidth, pixelHeight).data
  const grid = new Array<number>(cellWidth * cellHeight).fill(0)
  const counts = new Array<number>(cellWidth * cellHeight).fill(0)
  for (let y = 0; y < pixelHeight; y += 1) {
    const subY = Math.min(cellHeight - 1, Math.floor(y / SUPERSAMPLE))
    for (let x = 0; x < pixelWidth; x += 1) {
      const subX = Math.min(cellWidth - 1, Math.floor(x / SUPERSAMPLE))
      const index = subY * cellWidth + subX
      grid[index] += data[(y * pixelWidth + x) * 4 + 3] / 255
      counts[index] += 1
    }
  }
  for (let i = 0; i < grid.length; i += 1) grid[i] /= Math.max(1, counts[i])
  return grid
}

// Insertion-order LRU over a Map. A read refreshes the key to the newest
// position; a write appends and evicts the oldest keys until the map is within
// `limit`. Map preserves insertion order, so `keys().next()` is the oldest.
// Pure and DOM-free, so eviction is unit-testable without a canvas.
export function lruGet<K, V>(cache: Map<K, V>, key: K): V | undefined {
  const value = cache.get(key)
  if (value !== undefined) {
    cache.delete(key)
    cache.set(key, value)
  }
  return value
}

export function lruSet<K, V>(cache: Map<K, V>, key: K, value: V, limit: number): void {
  cache.delete(key)
  cache.set(key, value)
  while (cache.size > limit) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
}

// Bound the atlas cache so a long session that cycles through many charsets,
// cell sizes, or fonts cannot grow it without limit.
const ATLAS_CACHE_LIMIT = 32
const atlasCache = new Map<string, GlyphAtlas>()

// Browser-side atlas build. Rasterizes each glyph once, normalizes coverage, and
// caches per (charset, cell size, font). DOM-dependent; verified in the browser.
export function buildGlyphAtlas(
  chars: string[],
  opts: { cellWidth?: number; cellHeight?: number; font?: string } = {},
): GlyphAtlas {
  const cellWidth = Math.max(1, Math.round(opts.cellWidth ?? DEFAULT_CELL_WIDTH))
  const cellHeight = Math.max(1, Math.round(opts.cellHeight ?? DEFAULT_CELL_HEIGHT))
  const font = opts.font ?? DEFAULT_FONT
  const fontKey = `${JSON.stringify(chars)}|${cellWidth}x${cellHeight}|${font}`
  const cached = lruGet(atlasCache, fontKey)
  if (cached) return cached
  const rawGrids = chars.map((char) => rasterizeCoverage(char, cellWidth, cellHeight, font))
  const atlas = normalizeGlyphAtlas(chars, rawGrids, cellWidth, cellHeight, fontKey)
  lruSet(atlasCache, fontKey, atlas, ATLAS_CACHE_LIMIT)
  return atlas
}
