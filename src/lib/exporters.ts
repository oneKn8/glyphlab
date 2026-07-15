import type { GlyphArtwork } from './glyph-engine'

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function downloadBlob(blob: Blob, filename: string) {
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

export function artworkToAnsi(artwork: GlyphArtwork) {
  return artwork.rows.map((row) => {
    let previous = ''
    let output = ''
    for (const cell of row) {
      const match = cell.color.match(/\d+/g)
      const rgb = match?.slice(0, 3).join(';')
      if (rgb && rgb !== previous) {
        output += `\u001b[38;2;${rgb}m`
        previous = rgb
      }
      output += cell.char
    }
    return output + '\u001b[0m'
  }).join('\n')
}

export function downloadAnsi(artwork: GlyphArtwork) {
  downloadBlob(new Blob([artworkToAnsi(artwork)], { type: 'text/plain;charset=utf-8' }), 'glyphlab-art.ans')
}

export function artworkToSvg(artwork: GlyphArtwork, background: string, fontSize = 14) {
  const cellWidth = fontSize * 0.62
  const lineHeight = fontSize * 1.12
  const width = Math.ceil(artwork.columns * cellWidth + fontSize * 2)
  const height = Math.ceil(artwork.rowCount * lineHeight + fontSize * 2)
  const lines = artwork.rows.map((row, rowIndex) => {
    const spans = row.map((cell, columnIndex) =>
      `<text x="${fontSize + columnIndex * cellWidth}" y="${fontSize + rowIndex * lineHeight}" fill="${escapeHtml(cell.color)}">${escapeHtml(cell.char)}</text>`,
    ).join('')
    return spans
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${escapeHtml(background)}"/><g font-family="IBM Plex Mono, SFMono-Regular, Consolas, monospace" font-size="${fontSize}" dominant-baseline="hanging">${lines}</g></svg>`
}

export function downloadSvg(artwork: GlyphArtwork, background: string) {
  downloadBlob(new Blob([artworkToSvg(artwork, background)], { type: 'image/svg+xml;charset=utf-8' }), 'glyphlab-art.svg')
}

export function renderArtworkCanvas(artwork: GlyphArtwork, background: string, scale = 2) {
  const fontSize = 14 * scale
  const cellWidth = fontSize * 0.62
  const lineHeight = fontSize * 1.12
  const padding = fontSize
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(artwork.columns * cellWidth + padding * 2)
  canvas.height = Math.ceil(artwork.rowCount * lineHeight + padding * 2)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas export is not supported in this browser.')
  context.fillStyle = background
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.font = `${fontSize}px "IBM Plex Mono", "Apple Color Emoji", monospace`
  context.textBaseline = 'top'
  artwork.rows.forEach((row, rowIndex) => {
    row.forEach((cell, columnIndex) => {
      context.fillStyle = cell.color
      context.fillText(cell.char, padding + columnIndex * cellWidth, padding + rowIndex * lineHeight)
    })
  })
  return canvas
}

function canvasToBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not create the PNG.')), 'image/png')
  })
}

export async function downloadPng(artwork: GlyphArtwork, background: string) {
  const blob = await canvasToBlob(renderArtworkCanvas(artwork, background))
  downloadBlob(blob, 'glyphlab-art.png')
}

export async function copyPng(artwork: GlyphArtwork, background: string) {
  if (!('ClipboardItem' in window) || !navigator.clipboard?.write) {
    throw new Error('Image copy is not supported here. Use Download PNG instead.')
  }
  const blob = canvasToBlob(renderArtworkCanvas(artwork, background))
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
}
