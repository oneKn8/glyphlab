import type { GlyphArtwork, GlyphMode } from './glyph-engine'
import { graphemes } from './engine'

export type MessageTarget = 'off' | 'iphone-compact' | 'iphone-standard' | 'iphone-plus'

export const MESSAGE_TARGETS = {
  off: { label: 'Any screen', fallbackColumns: null, bubbleWidth: null },
  'iphone-compact': { label: 'iPhone compact', fallbackColumns: 15, bubbleWidth: 220 },
  'iphone-standard': { label: 'iPhone standard', fallbackColumns: 18, bubbleWidth: 260 },
  'iphone-plus': { label: 'iPhone wide', fallbackColumns: 21, bubbleWidth: 300 },
} as const

// The distinct glyph vocabulary each mode can emit, widest-first-agnostic, used
// only to estimate the widest cell for bubble-fit math. The leading U+2800 is
// the message-safe blank the fill sentinel measures at. Contour emits the four
// direction glyphs, the '+' junction, and the ' ' '.' ':' fill ramp; it never
// emits '#'. Keep each entry in sync with its renderer's real output.
export const MODE_GLYPHS: Record<GlyphMode, string> = {
  ascii: '⠀ .,:;irsXA253hMHGS#9B&@',
  contour: '⠀ .:-/|\\+',
  blocks: '⠀ ░▒▓█',
  braille: '⠀⣿⣶⡿⠿',
  halftone: '⠀ ·•●█',
  emoji: '▫️⚫🟤🟥🍊🟧🌕🟨🟩🌲🩵🟦🌊🟪🍇🩷🌸⬜☁️',
  custom: '⠀ .o+=#@',
  illusion: '⠀ ·:+x#█',
  // Pixels emit the upper half block; craft modes emit the full block. Craft
  // previews render on canvas, not the message grid, but every mode needs a glyph
  // vocabulary entry for the bubble-fit width estimate.
  pixels: '⠀▀',
  lego: '⠀█',
  perler: '⠀█',
  stitch: '⠀█',
  knit: '⠀█',
  mc: '⠀█',
}

function messageContext() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) return null
  context.font = '400 17px -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif'
  return context
}

export function columnsForMessageTarget(mode: GlyphMode, target: MessageTarget, customRamp = '') {
  if (target === 'off') return null
  const targetConfig = MESSAGE_TARGETS[target]
  const context = messageContext()
  if (!context) return targetConfig.fallbackColumns
  const candidates = graphemes(mode === 'custom' ? `⠀${customRamp}` : MODE_GLYPHS[mode])
  const widestGlyph = Math.max(...candidates.map((glyph) => context.measureText(glyph).width), 1)
  return Math.max(8, Math.floor((targetConfig.bubbleWidth * 0.9) / widestGlyph))
}

export function toMessageSafeText(text: string, mode: GlyphMode) {
  const blank = mode === 'emoji' ? '▫️' : '\u2800'
  return text
    .split('\n')
    .map((line) => line.replace(/ +$/u, '').replaceAll(' ', blank))
    .join('\n')
}

export function estimateMessageFit(
  artwork: GlyphArtwork,
  mode: GlyphMode,
  target: MessageTarget,
) {
  if (target === 'off') return { fits: true, widest: 0, limit: 0 }
  const targetConfig = MESSAGE_TARGETS[target]
  if (typeof document === 'undefined') return { fits: true, widest: 0, limit: targetConfig.bubbleWidth }
  const context = messageContext()
  if (!context) return { fits: true, widest: 0, limit: targetConfig.bubbleWidth }
  const text = toMessageSafeText(artwork.text, mode)
  const widest = Math.max(...text.split('\n').map((line) => context.measureText(line).width), 0)
  const limit = targetConfig.bubbleWidth * 0.9
  return { fits: widest <= limit, widest, limit }
}
