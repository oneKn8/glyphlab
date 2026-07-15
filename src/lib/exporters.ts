import type { GlyphArtwork, GlyphCell } from './glyph-engine'
import { ANSI_16, hexToRgb, nearestPaletteIndex, nearestXterm256 } from './glyph-engine'
import { drawArtworkToCanvas, GLYPH_CELL_ASPECT, GLYPH_LINE_HEIGHT } from './raster'

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

// Cell colors are always produced by the engine as either a hex string or an
// `rgb(r g b)` string. Only those two shapes are trusted; anything else falls
// back to opaque black so a hostile value can never leak into a style attribute.
function sanitizeColor(color: string): string {
  if (/^#[0-9a-fA-F]{3}$/.test(color) || /^#[0-9a-fA-F]{6}$/.test(color)) return color
  if (/^rgba?\(\s*[\d.]+[\s,]+[\d.]+[\s,]+[\d.]+(?:[\s,/]+[\d.]+)?\s*\)$/.test(color)) return color
  return '#000000'
}

function cellRgb(color: string): { r: number; g: number; b: number } {
  if (color.startsWith('#')) return hexToRgb(color)
  const match = color.match(/[\d.]+/g)
  if (match && match.length >= 3) {
    return { r: Math.round(+match[0]), g: Math.round(+match[1]), b: Math.round(+match[2]) }
  }
  return { r: 255, g: 255, b: 255 }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadText(text: string, filename = 'glyphlab-art.txt') {
  downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), filename)
}

// --- ANSI ------------------------------------------------------------------

export type AnsiProfile = 'truecolor' | '256' | '16' | 'mono'

// Foreground escape for one cell color under the chosen profile. Returns '' for
// mono (no color sequences at all).
function ansiForeground(color: string, profile: AnsiProfile): string {
  if (profile === 'mono') return ''
  const rgb = cellRgb(color)
  if (profile === 'truecolor') return `[38;2;${rgb.r};${rgb.g};${rgb.b}m`
  if (profile === '256') return `[38;5;${nearestXterm256(rgb)}m`
  // 16-color: index 0-15 addressed through the 256-color escape (a legal alias).
  return `[38;5;${nearestPaletteIndex(rgb, ANSI_16)}m`
}

// Background escape for one cell color under the chosen profile. Mono ignores
// background entirely. The 16-color profile uses the SGR background family
// (40-47 standard, 100-107 bright), not a 256 alias, matching the spec.
function ansiBackground(color: string, profile: AnsiProfile): string {
  if (profile === 'mono') return ''
  const rgb = cellRgb(color)
  if (profile === 'truecolor') return `[48;2;${rgb.r};${rgb.g};${rgb.b}m`
  if (profile === '256') return `[48;5;${nearestXterm256(rgb)}m`
  const index = nearestPaletteIndex(rgb, ANSI_16)
  return `[${index < 8 ? 40 + index : 100 + (index - 8)}m`
}

export function artworkToAnsi(artwork: GlyphArtwork, profile: AnsiProfile = 'truecolor') {
  if (profile === 'mono') {
    return artwork.rows.map((row) => row.map((cell) => cell.char).join('')).join('\n')
  }
  return artwork.rows.map((row) => {
    // Foreground and background runs are tracked independently so each code is
    // only re-emitted when its own color changes. activeBg = '' models the
    // default background; ending a background run emits [49m to restore it. When
    // no cell in the row carries a background this loop is byte-identical to before.
    let previousFg = ''
    let activeBg = ''
    let output = ''
    for (const cell of row) {
      const fg = ansiForeground(cell.color, profile)
      if (fg && fg !== previousFg) {
        output += fg
        previousFg = fg
      }
      const bg = cell.background ? ansiBackground(cell.background, profile) : ''
      if (bg !== activeBg) {
        output += bg || `[49m`
        activeBg = bg
      }
      output += cell.char
    }
    return output + '[0m'
  }).join('\n')
}

export function downloadAnsi(artwork: GlyphArtwork, profile: AnsiProfile = 'truecolor') {
  downloadBlob(new Blob([artworkToAnsi(artwork, profile)], { type: 'text/plain;charset=utf-8' }), 'glyphlab-art.ans')
}

// --- SVG -------------------------------------------------------------------

export function artworkToSvg(artwork: GlyphArtwork, background: string, fontSize = 14) {
  const cellWidth = fontSize * GLYPH_CELL_ASPECT
  const lineHeight = fontSize * GLYPH_LINE_HEIGHT
  const width = Math.ceil(artwork.columns * cellWidth + fontSize * 2)
  const height = Math.ceil(artwork.rowCount * lineHeight + fontSize * 2)
  // Cells with a background contribute a cell-sized rect that paints behind the
  // text layer. The rects accumulate into their own <g> emitted only when at
  // least one cell has a background, so background-free art is unchanged.
  let backgroundRects = ''
  const lines = artwork.rows.map((row, rowIndex) => {
    const spans = row.map((cell, columnIndex) => {
      if (cell.background) {
        backgroundRects += `<rect x="${fontSize + columnIndex * cellWidth}" y="${fontSize + rowIndex * lineHeight}" width="${cellWidth}" height="${lineHeight}" fill="${escapeHtml(sanitizeColor(cell.background))}"/>`
      }
      return `<text x="${fontSize + columnIndex * cellWidth}" y="${fontSize + rowIndex * lineHeight}" fill="${escapeHtml(cell.color)}">${escapeHtml(cell.char)}</text>`
    }).join('')
    return spans
  }).join('')
  const backgroundLayer = backgroundRects ? `<g>${backgroundRects}</g>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${escapeHtml(background)}"/>${backgroundLayer}<g font-family="IBM Plex Mono, SFMono-Regular, Consolas, monospace" font-size="${fontSize}" dominant-baseline="hanging">${lines}</g></svg>`
}

export function downloadSvg(artwork: GlyphArtwork, background: string) {
  downloadBlob(new Blob([artworkToSvg(artwork, background)], { type: 'image/svg+xml;charset=utf-8' }), 'glyphlab-art.svg')
}

// --- HTML ------------------------------------------------------------------

// Run-length merge a row into <span> runs sharing both foreground and background
// color, escaping both the glyph text and the sanitized colors. A run breaks
// when either color changes. When no cell carries a background, this collapses
// to the previous color-only behavior byte-for-byte.
function rowToSpans(row: GlyphCell[]): string {
  let html = ''
  let index = 0
  while (index < row.length) {
    const color = row[index].color
    const background = row[index].background
    let text = row[index].char
    let next = index + 1
    while (next < row.length && row[next].color === color && row[next].background === background) {
      text += row[next].char
      next += 1
    }
    const style = background
      ? `color:${escapeHtml(sanitizeColor(color))};background-color:${escapeHtml(sanitizeColor(background))}`
      : `color:${escapeHtml(sanitizeColor(color))}`
    html += `<span style="${style}">${escapeHtml(text)}</span>`
    index = next
  }
  return html
}

// The inner run-length span markup for one artwork (no document wrapper). The
// HTML movie player embeds one of these strings per frame into its stage, so it
// is exported separately from the full-document artworkToHtml.
export function artworkToHtmlBody(artwork: GlyphArtwork): string {
  return artwork.rows.map(rowToSpans).join('\n')
}

export function artworkToHtml(artwork: GlyphArtwork, background: string) {
  const body = artworkToHtmlBody(artwork)
  const bg = escapeHtml(sanitizeColor(background))
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GlyphLab art</title>
<style>
  html, body { margin: 0; background: ${bg}; }
  pre.glyphlab {
    margin: 0;
    padding: 16px;
    font: 14px/${GLYPH_LINE_HEIGHT} "IBM Plex Mono", ui-monospace, SFMono-Regular, Consolas, monospace;
    white-space: pre;
    overflow-x: auto;
  }
</style>
</head>
<body>
<pre class="glyphlab">${body}</pre>
</body>
</html>
`
}

export function downloadHtml(artwork: GlyphArtwork, background: string) {
  downloadBlob(new Blob([artworkToHtml(artwork, background)], { type: 'text/html;charset=utf-8' }), 'glyphlab-art.html')
}

// Rich clipboard writes need both ClipboardItem and the async clipboard write
// API. Guard once; `fallbackHint` names the plain-download path to steer the
// caller toward when the environment cannot do a rich copy.
function ensureClipboardWrite(fallbackHint: string) {
  if (!('ClipboardItem' in window) || !navigator.clipboard?.write) {
    throw new Error(fallbackHint)
  }
}

// Rich clipboard: text/html for editors that accept markup, text/plain as the
// universal fallback. Both are placed in a single ClipboardItem.
export async function copyRichHtml(artwork: GlyphArtwork, background: string) {
  ensureClipboardWrite('Rich copy is not supported here. Use Copy text instead.')
  const html = artworkToHtml(artwork, background)
  await navigator.clipboard.write([
    new ClipboardItem({
      'text/html': new Blob([html], { type: 'text/html' }),
      'text/plain': new Blob([artwork.text], { type: 'text/plain' }),
    }),
  ])
}

// --- Markdown --------------------------------------------------------------

// Fenced code block for chat platforms. The fence is grown to one backtick more
// than the longest backtick run in the art so embedded backticks cannot break
// out of the block.
export function toMarkdownFence(artwork: GlyphArtwork, language = '') {
  const longestRun = (artwork.text.match(/`+/g) ?? []).reduce((max, run) => Math.max(max, run.length), 0)
  const fence = '`'.repeat(Math.max(3, longestRun + 1))
  return `${fence}${language}\n${artwork.text}\n${fence}`
}

// --- PNG -------------------------------------------------------------------

export interface PngOptions {
  // 1, 2, or 4. Larger scales render crisper glyphs at a larger file size.
  scale?: number
  // true paints no background (transparent PNG); false fills with `background`.
  transparent?: boolean
}

export function renderArtworkCanvas(artwork: GlyphArtwork, background: string, options: PngOptions = {}) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas export is not supported in this browser.')
  drawArtworkToCanvas(artwork, context, {
    background: options.transparent ? null : background,
    scale: options.scale ?? 2,
  })
  return canvas
}

function canvasToBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not create the PNG.')), 'image/png')
  })
}

export async function downloadPng(artwork: GlyphArtwork, background: string, options: PngOptions = {}) {
  const blob = await canvasToBlob(renderArtworkCanvas(artwork, background, options))
  downloadBlob(blob, 'glyphlab-art.png')
}

export async function copyPng(artwork: GlyphArtwork, background: string, options: PngOptions = {}) {
  ensureClipboardWrite('Image copy is not supported here. Use Download PNG instead.')
  const blob = canvasToBlob(renderArtworkCanvas(artwork, background, options))
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
}
