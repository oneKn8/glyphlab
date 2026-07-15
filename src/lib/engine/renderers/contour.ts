import type { Dimensions, GlyphArtwork, GlyphCell, RenderSettings } from '../types'
import { colorFromContext, createColorContext } from '../color'
import { adjustSamples, createSamples, makeArtwork, sobelField } from '../sampling'

// Directional glyphs by edge-tangent orientation in screen coordinates (y points
// down). Tangent 0 is horizontal '-', 45 deg is '\', 90 deg is '|', 135 deg is '/'.
const DIRECTION_GLYPHS = ['-', '\\', '|', '/'] as const
// Faint ramp for cells below the edge threshold, so contour lines dominate.
const FILL_RAMP = [' ', ' ', '.', ':']

// Pick a directional glyph from the gradient angle. The edge tangent is the
// gradient direction rotated by 90 degrees; bucketed into four line glyphs.
export function directionGlyph(angle: number): string {
  const tangent = angle + Math.PI / 2
  let normalized = tangent % Math.PI
  if (normalized < 0) normalized += Math.PI
  const bucket = Math.round(normalized / (Math.PI / 4)) % 4
  return DIRECTION_GLYPHS[bucket]
}

export function renderContour(image: ImageData, settings: RenderSettings, dims: Dimensions): GlyphArtwork {
  const { columns, rows } = dims
  const samples = adjustSamples(createSamples(image, columns, rows, settings), settings)
  const values = samples.map((row) => row.map((sample) => sample.luminance))
  const field = sobelField(values)
  const threshold = Math.max(0.05, settings.threshold * 0.6)

  // Pass 1: classify each cell as an edge with a directional glyph or a faint fill.
  const edge = samples.map((row, y) => row.map((_, x) => field[y][x].magnitude >= threshold))
  const glyph = samples.map((row, y) => row.map((_, x) =>
    edge[y][x] ? directionGlyph(field[y][x].angle) : ''))

  // Pass 2: a cell where differently-oriented strokes meet reads as a junction.
  const isJunction = (y: number, x: number) => {
    if (!edge[y][x]) return false
    let differing = 0
    const neighbors = [[y - 1, x], [y + 1, x], [y, x - 1], [y, x + 1]]
    for (const [ny, nx] of neighbors) {
      if (ny < 0 || nx < 0 || ny >= glyph.length || nx >= glyph[ny].length) continue
      if (edge[ny][nx] && glyph[ny][nx] !== glyph[y][x]) differing += 1
    }
    return differing >= 2
  }

  const colorContext = createColorContext(settings)
  const outputRows = samples.map((row, y) => row.map((sample, x): GlyphCell => {
    let char: string
    let weight: number
    if (edge[y][x]) {
      char = isJunction(y, x) ? '+' : glyph[y][x]
      weight = Math.max(sample.luminance, field[y][x].magnitude)
    } else {
      const index = Math.min(FILL_RAMP.length - 1, Math.floor(sample.luminance * FILL_RAMP.length))
      char = FILL_RAMP[index]
      weight = sample.luminance * 0.5
    }
    return {
      char,
      color: colorFromContext({ ...sample, luminance: weight }, colorContext),
      luminance: weight,
    }
  }))
  return makeArtwork(outputRows, image)
}
