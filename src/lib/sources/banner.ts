// Banner source: rasterize typed text into an ImageData that flows through the
// normal glyph pipeline. This is a source, not a mode: the text becomes an
// image, and any mode can then re-render it as glyphs. Multi-line via '\n'.

const FONT_FAMILY = '"IBM Plex Mono", monospace'
const BASE_FONT_SIZE = 120
const LINE_HEIGHT_RATIO = 1.2
const PADDING_RATIO = 0.4
const MAX_SIDE = 1400

export interface BannerOptions {
  text: string
  foreground?: string
  background?: string
}

export interface BannerDimensions {
  width: number
  height: number
  padding: number
  lineHeight: number
}

// Pure layout: canvas size for a set of measured line widths at `fontSize`.
export function bannerDimensions(lineWidths: number[], fontSize: number): BannerDimensions {
  const padding = Math.round(fontSize * PADDING_RATIO)
  const lineHeight = Math.round(fontSize * LINE_HEIGHT_RATIO)
  const maxWidth = lineWidths.length ? Math.max(1, ...lineWidths) : 1
  const lineCount = Math.max(1, lineWidths.length)
  return {
    padding,
    lineHeight,
    width: Math.ceil(maxWidth + padding * 2),
    height: Math.ceil(lineHeight * lineCount + padding * 2),
  }
}

export function rasterizeBanner({ text, foreground = '#f4f4f5', background = '#0c0d0d' }: BannerOptions): ImageData {
  const lines = text.length ? text.split('\n') : [' ']
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Your browser could not open the banner canvas.')

  const measure = (size: number) => {
    context.font = `bold ${size}px ${FONT_FAMILY}`
    return lines.map((line) => context.measureText(line.length ? line : ' ').width)
  }

  let fontSize = BASE_FONT_SIZE
  let widths = measure(fontSize)
  let dimensions = bannerDimensions(widths, fontSize)

  // Keep the rasterized banner inside the pipeline's source cap. Text width
  // scales linearly with font size, so one proportional pass is exact.
  const longest = Math.max(dimensions.width, dimensions.height)
  if (longest > MAX_SIDE) {
    fontSize = Math.max(8, (fontSize * MAX_SIDE) / longest)
    widths = measure(fontSize)
    dimensions = bannerDimensions(widths, fontSize)
  }

  canvas.width = dimensions.width
  canvas.height = dimensions.height
  // Resizing the canvas resets context state; reconfigure font and colours.
  context.font = `bold ${fontSize}px ${FONT_FAMILY}`
  context.textBaseline = 'top'
  context.fillStyle = background
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = foreground
  lines.forEach((line, index) => {
    context.fillText(line, dimensions.padding, dimensions.padding + index * dimensions.lineHeight)
  })

  return context.getImageData(0, 0, canvas.width, canvas.height)
}
