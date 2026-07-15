// Craft pattern-chart and physical-export builders.
//
// Data provenance (no guessed values):
// - Cross-stitch chart symbols: the verified 45-glyph pure-ASCII set, ordered
//   most-distinct-first (source: DMC research, adrianj/CrossStitchCreator
//   convention). One distinct single glyph per color for the first 45; beyond
//   that a unique two-glyph (band + base) pair per color, so every one of the
//   125 DMC flosses gets a distinct chart symbol and the legend says so honestly.
// - BrickLink Wanted List XML: root INVENTORY, item ITEM, ITEMTYPE=P,
//   ITEMID=3024 (Plate 1 x 1), COLOR=BrickLink color id, MINQTY, CONDITION=N.
//   Verified against BrickLink help ID 207 (Wanted List Mass Upload).
// - Minecraft .mcfunction: one setblock per line, no leading slash, '#' begins a
//   comment line, '~' relative coords, Java Edition 1.13+ flattened block ids.
//   Verified against minecraft.wiki Function / Commands/setblock pages.
//
// Craft types come from the craft renderer contract (engine/renderers/craft).
// They are imported type-only so this module carries no runtime dependency on
// the parallel craft build; all runtime behavior is self-contained.

import type { GlyphArtwork } from './glyph-engine'
import type { CraftReport, CraftColorCount } from './engine/renderers/craft'

// 44 pure-ASCII stitch symbols, most-distinct-first (verified research set).
const STITCH_SYMBOLS = 'XO@#%&*HAEKMWZSVYUTNRPFLCDGJBQ+=?!$2345679<>~'.split('')

// Perler/Hama pegboards are 29x29 pegs; charts mark panel splits at that stride.
const PERLER_BOARD_SIZE = 29

// mcfunction wall cap: setblock spam past this is impractical and slow to run.
const MC_MAX = 96

// Chart cell size in px. Every craft draws square cells except knit: a knit
// stitch is wider than tall (20 sts x 26 rows / 10 cm), so knit cells are drawn
// wider than tall by rows/stitches = 26/20, the way knitter's proportional graph
// paper previews the real fabric shape.
const CHART_CELL_PX = 14
const KNIT_CHART_ASPECT = 26 / 20

// Drawn cell width/height for a craft's chart. Height is fixed; knit widens.
function chartCell(craft: CraftReport['craft']): { w: number; h: number } {
  const h = CHART_CELL_PX
  return { w: craft === 'knit' ? h * KNIT_CHART_ASPECT : h, h }
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

// Only hex or rgb() color strings are trusted into a style/fill attribute; any
// other shape collapses to opaque black so a hostile value cannot escape.
function sanitizeColor(color: string): string {
  if (/^#[0-9a-fA-F]{3}$/.test(color) || /^#[0-9a-fA-F]{6}$/.test(color)) return color
  if (/^rgba?\(\s*[\d.]+[\s,]+[\d.]+[\s,]+[\d.]+(?:[\s,/]+[\d.]+)?\s*\)$/.test(color)) return color
  return '#000000'
}

// Normalize any cell/palette color to a lowercase #rrggbb key for lookups.
function hexKey(color: string): string {
  const value = color.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return value.toLowerCase()
  if (/^#[0-9a-fA-F]{3}$/.test(value)) {
    const [r, g, b] = value.slice(1)
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }
  const match = value.match(/\d+/g)
  if (match && match.length >= 3) {
    const clamp = (n: number) => Math.max(0, Math.min(255, n))
    const to2 = (n: number) => clamp(Math.round(n)).toString(16).padStart(2, '0')
    return `#${to2(+match[0])}${to2(+match[1])}${to2(+match[2])}`.toLowerCase()
  }
  return '#000000'
}

// Pick black or white for a symbol drawn on a colored cell, by Rec.601 luma.
function contrastInk(color: string): string {
  const key = hexKey(color)
  const r = parseInt(key.slice(1, 3), 16)
  const g = parseInt(key.slice(3, 5), 16)
  const b = parseInt(key.slice(5, 7), 16)
  return 0.299 * r + 0.587 * g + 0.114 * b > 140 ? '#000000' : '#ffffff'
}

// The i-th used color's chart symbol. The first 45 colors get a single distinct
// glyph. Past that, a two-glyph pair: a "band" glyph (which wrap we are in) then
// the base glyph. (band, base) is unique for every index below 45 x 45 = 2025,
// and the DMC palette holds only 125 colors, so every color keeps a distinct
// symbol - no collision like the old index % 45 doubling, which aliased colors
// 45 and 90 both to 'XX'. Two-char symbols never collide with the one-char
// singles either, so the whole map is injective across the full palette.
function symbolFor(index: number): string {
  const n = STITCH_SYMBOLS.length
  if (index < n) return STITCH_SYMBOLS[index]
  const band = Math.floor(index / n)
  return STITCH_SYMBOLS[band] + STITCH_SYMBOLS[index % n]
}

interface ColorMeta {
  meta: CraftColorCount
  index: number
  symbol: string
}

// Map a report's used colors to {index, symbol} keyed by normalized hex so the
// grid cell and the legend row for a color always agree on its symbol.
function colorLookup(report: CraftReport): Map<string, ColorMeta> {
  const map = new Map<string, ColorMeta>()
  report.counts.forEach((meta: CraftColorCount, index: number) => {
    map.set(hexKey(meta.hex), { meta, index, symbol: symbolFor(index) })
  })
  return map
}

function craftReportOf(artwork: GlyphArtwork): CraftReport {
  const report = artwork.craft
  if (!report) throw new Error('buildPatternChart requires an artwork carrying a craft report.')
  return report
}

// Per-craft footer note shown below the chart. Pure text, escaped by the caller.
function footerNote(report: CraftReport): string {
  const oversized = report.counts.length > STITCH_SYMBOLS.length
  switch (report.craft) {
    case 'stitch': {
      const paired = oversized
        ? ` This chart uses ${report.counts.length} colors; the ${report.counts.length - STITCH_SYMBOLS.length} beyond the ${STITCH_SYMBOLS.length} single-glyph symbols each use a unique two-glyph pair, so every floss keeps a distinct symbol.`
        : ''
      return `Cross-stitch chart. Finished size assumes the fabric count in the size line above; each square is one full cross.${paired}`
    }
    case 'perler':
      return `Perler / Hama midi beads. Bold lines every ${PERLER_BOARD_SIZE} cells mark ${PERLER_BOARD_SIZE}x${PERLER_BOARD_SIZE} pegboard panel splits: ${panelCount(report)} panels total.`
    case 'knit':
      return 'Knitting chart. Read right to left on odd (right-side) rows and left to right on even rows; row numbers alternate sides to match. Each square is one stitch.'
    case 'lego':
      return 'LEGO plate mosaic (1x1 plates, part 3024). Build on baseplates sized to the grid; bold rulers every 10 studs help align rows.'
    case 'mc':
      return 'Minecraft block mosaic. Codes are Java Edition 1.13+ block ids across the wool and terracotta families; each wool block shares its map color with the same-dye concrete block, so a concrete block may be substituted for any wool id at no color cost.'
    default:
      return ''
  }
}

function panelCount(report: CraftReport): number {
  const across = Math.ceil(report.columns / PERLER_BOARD_SIZE)
  const down = Math.ceil(report.rows / PERLER_BOARD_SIZE)
  return across * down
}

// --- Pattern chart ---------------------------------------------------------

export interface ChartOptions {
  format: 'html' | 'svg'
}

export function buildPatternChart(artwork: GlyphArtwork, opts: ChartOptions): string {
  const report = craftReportOf(artwork)
  return opts.format === 'svg' ? buildChartSvg(artwork, report) : buildChartHtml(artwork, report)
}

function physicalLine(report: CraftReport): string {
  return `Physical size: ${report.physical.label} (${report.columns} x ${report.rows} cells, ${report.totalCells} pieces)`
}

function buildChartHtml(artwork: GlyphArtwork, report: CraftReport): string {
  const stitch = report.craft === 'stitch'
  const lookup = colorLookup(report)
  const cols = report.columns
  const rows = report.rows
  const { w: cellW, h: cellH } = chartCell(report.craft)

  // Column-number header: numbers show at every 10th column ruler line.
  let head = '<th class="corner"></th>'
  for (let c = 0; c < cols; c++) {
    const label = (c + 1) % 10 === 0 ? String(c + 1) : ''
    head += `<th class="cn${(c + 1) % 10 === 0 ? ' c10' : ''}">${label}</th>`
  }

  let body = ''
  for (let r = 0; r < rows; r++) {
    const rowClass = (r + 1) % 10 === 0 ? ' class="r10"' : ''
    const rowLabel = (r + 1) % 10 === 0 ? String(r + 1) : ''
    let cells = `<th class="rn">${rowLabel}</th>`
    const gridRow = artwork.rows[r] ?? []
    for (let c = 0; c < cols; c++) {
      const color = sanitizeColor(gridRow[c]?.color ?? '#ffffff')
      const info = lookup.get(hexKey(color))
      const cellClass = `cell${(c + 1) % 10 === 0 ? ' c10' : ''}`
      if (stitch && info) {
        const ink = contrastInk(color)
        cells += `<td class="${cellClass}" style="background:${escapeHtml(color)};color:${ink}">${escapeHtml(info.symbol)}</td>`
      } else {
        cells += `<td class="${cellClass}" style="background:${escapeHtml(color)}"></td>`
      }
    }
    body += `<tr${rowClass}>${cells}</tr>`
  }

  const legendHead = `${stitch ? '<th>Symbol</th>' : ''}<th>Color</th><th>Name</th><th>Code</th><th>Count</th>`
  const legendRows = report.counts
    .map((color: CraftColorCount, index: number) => {
      const swatch = `<span class="swatch" style="background:${escapeHtml(sanitizeColor(color.hex))}"></span>`
      const symCell = stitch ? `<td class="sym">${escapeHtml(symbolFor(index))}</td>` : ''
      return `<tr class="legend-row">${symCell}<td>${swatch}</td><td>${escapeHtml(color.name)}</td><td>${escapeHtml(color.code)}</td><td>${color.count}</td></tr>`
    })
    .join('')

  const title = report.craft.toUpperCase() + ' pattern chart'

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; padding: 24px; background: #ffffff; color: #111111; font-family: Arial, Helvetica, sans-serif; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  p.phys { font-family: "Courier New", monospace; font-size: 12px; margin: 0 0 16px; }
  .grid-wrap { overflow-x: auto; }
  table.chart { border-collapse: collapse; margin-bottom: 20px; }
  table.chart td.cell { width: ${cellW}px; height: ${cellH}px; padding: 0; border: 1px solid #d9d9d9; text-align: center; font: 9px/${cellH}px "Courier New", monospace; }
  table.chart td.c10 { border-right: 2px solid #333333; }
  table.chart tr.r10 td { border-bottom: 2px solid #333333; }
  table.chart th.cn { font: 600 9px "Courier New", monospace; color: #333333; height: 16px; min-width: ${cellW}px; text-align: center; }
  table.chart th.rn { font: 600 9px "Courier New", monospace; color: #333333; height: ${cellH}px; min-width: 16px; text-align: center; }
  table.chart th.c10 { border-right: 2px solid #333333; }
  table.legend { border-collapse: collapse; font-size: 12px; }
  table.legend th, table.legend td { border: 1px solid #cccccc; padding: 3px 8px; text-align: left; }
  table.legend td.sym { font-family: "Courier New", monospace; text-align: center; }
  .swatch { display: inline-block; width: 16px; height: 16px; border: 1px solid #999999; vertical-align: middle; }
  p.footer { font-size: 12px; color: #333333; max-width: 640px; margin-top: 16px; }
  @media print {
    body { padding: 0; }
    table.chart { page-break-inside: avoid; }
    table.legend { page-break-before: auto; }
    .grid-wrap { overflow: visible; }
  }
</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<p class="phys">${escapeHtml(physicalLine(report))}</p>
<div class="grid-wrap">
<table class="chart"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
</div>
<table class="legend"><thead><tr>${legendHead}</tr></thead><tbody>${legendRows}</tbody></table>
<p class="footer">${escapeHtml(footerNote(report))}</p>
</body>
</html>
`
}

function buildChartSvg(artwork: GlyphArtwork, report: CraftReport): string {
  const stitch = report.craft === 'stitch'
  const lookup = colorLookup(report)
  const cols = report.columns
  const rows = report.rows

  const { w: cellW, h: cellH } = chartCell(report.craft)
  const pad = 26 // top/left ruler gutter for numbers
  const gridW = cols * cellW
  const gridH = rows * cellH
  const legendTop = pad + gridH + 28
  const legendRowH = 22
  const legendH = 24 + report.counts.length * legendRowH + 40
  const width = Math.max(pad + gridW + 8, 360)
  const height = legendTop + legendH

  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="monospace">`,
  )
  parts.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff"></rect>`)

  // Title + physical line.
  parts.push(
    `<text x="${pad}" y="16" font-size="13" font-weight="bold" fill="#111111">${escapeHtml(report.craft.toUpperCase() + ' pattern chart')}</text>`,
  )

  // Cells.
  for (let r = 0; r < rows; r++) {
    const gridRow = artwork.rows[r] ?? []
    for (let c = 0; c < cols; c++) {
      const color = sanitizeColor(gridRow[c]?.color ?? '#ffffff')
      const x = pad + c * cellW
      const y = pad + r * cellH
      parts.push(
        `<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" fill="${escapeXml(color)}" stroke="#dddddd" stroke-width="0.5"></rect>`,
      )
      if (stitch) {
        const info = lookup.get(hexKey(color))
        if (info) {
          parts.push(
            `<text x="${x + cellW / 2}" y="${y + cellH - 4}" font-size="10" text-anchor="middle" fill="${contrastInk(color)}">${escapeXml(info.symbol)}</text>`,
          )
        }
      }
    }
  }

  // Bold rulers + edge numbers every 10 cells.
  for (let c = 10; c <= cols; c += 10) {
    const x = pad + c * cellW
    parts.push(`<line x1="${x}" y1="${pad}" x2="${x}" y2="${pad + gridH}" stroke="#333333" stroke-width="1.5"></line>`)
    parts.push(`<text x="${x}" y="${pad - 6}" font-size="9" text-anchor="middle" fill="#333333">${c}</text>`)
  }
  for (let r = 10; r <= rows; r += 10) {
    const y = pad + r * cellH
    parts.push(`<line x1="${pad}" y1="${y}" x2="${pad + gridW}" y2="${y}" stroke="#333333" stroke-width="1.5"></line>`)
    parts.push(`<text x="${pad - 6}" y="${y + 3}" font-size="9" text-anchor="end" fill="#333333">${r}</text>`)
  }

  // Physical size line above the legend.
  parts.push(
    `<text x="${pad}" y="${pad + gridH + 18}" font-size="11" fill="#111111">${escapeXml(physicalLine(report))}</text>`,
  )

  // Legend.
  report.counts.forEach((color: CraftColorCount, index: number) => {
    const y = legendTop + index * legendRowH
    parts.push(
      `<rect x="${pad}" y="${y}" width="16" height="16" fill="${escapeXml(sanitizeColor(color.hex))}" stroke="#999999" stroke-width="1"></rect>`,
    )
    let textX = pad + 24
    if (stitch) {
      parts.push(
        `<text x="${textX}" y="${y + 12}" font-size="11" fill="#111111">${escapeXml(symbolFor(index))}</text>`,
      )
      textX += 20
    }
    parts.push(
      `<text x="${textX}" y="${y + 12}" font-size="11" fill="#111111">${escapeXml(`${color.name}  ${color.code}  x${color.count}`)}</text>`,
    )
  })

  // Footer note, wrapped to a single line (SVG has no auto-wrap; kept short).
  parts.push(
    `<text x="${pad}" y="${legendTop + report.counts.length * legendRowH + 24}" font-size="10" fill="#333333">${escapeXml(footerNote(report))}</text>`,
  )

  parts.push('</svg>')
  return parts.join('')
}

// --- Minecraft function ----------------------------------------------------

export function buildMcFunction(artwork: GlyphArtwork): string {
  const report = craftReportOf(artwork)
  if (report.craft !== 'mc') {
    throw new Error('buildMcFunction is only valid for the Minecraft (mc) craft.')
  }
  const cols = report.columns
  const rows = report.rows
  // Columns are bounded to MC_MAX by the settings guard (the mc column cap), so a
  // wider grid can only come from a malformed report; that is the one impossible
  // case we still refuse. Rows derive from the source aspect and are uncapped, so
  // a tall image at the max column count legitimately overflows the block cap.
  // Rather than refuse a render the user reached with the only size control, we
  // emit the top MC_MAX rows and say so honestly in the header.
  if (cols > MC_MAX) {
    throw new Error(`Minecraft export is capped at ${MC_MAX}x${MC_MAX} blocks; this pattern is ${cols} columns wide. Lower the Resolution.`)
  }
  const emittedRows = Math.min(rows, MC_MAX)
  const cropped = rows > MC_MAX

  const codeByHex = new Map<string, string>()
  for (const color of report.counts) codeByHex.set(hexKey(color.hex), color.code)

  const header = [
    '# GlyphLab pattern',
    cropped
      ? `# ${cols}x${rows} blocks (${report.totalCells} total), cropped to the top ${cols}x${emittedRows} to fit the ${MC_MAX}x${MC_MAX} cap - lower the Resolution for the full height`
      : `# ${cols}x${rows} blocks, ${report.totalCells} total`,
    '# Minecraft Java Edition 1.13+ (flattened block ids). Stand facing the wall',
    '# and run: /function <namespace>:glyphlab',
  ]

  const halfCols = Math.floor(cols / 2)
  const lines: string[] = [...header]
  for (let r = 0; r < emittedRows; r++) {
    const gridRow = artwork.rows[r] ?? []
    for (let c = 0; c < cols; c++) {
      const color = gridRow[c]?.color ?? '#000000'
      const blockId = codeByHex.get(hexKey(color))
      if (!blockId) {
        throw new Error(`Cell at row ${r}, column ${c} is not a palette color; cannot map to a block id.`)
      }
      const dx = c - halfCols
      const dy = emittedRows - r
      lines.push(`setblock ~${dx} ~${dy} ~ ${blockId}`)
    }
  }
  return lines.join('\n') + '\n'
}

// --- BrickLink Wanted List XML ---------------------------------------------

export function buildBrickLinkXml(report: CraftReport): string {
  if (report.craft !== 'lego') {
    throw new Error('buildBrickLinkXml is only valid for the LEGO (lego) craft.')
  }
  const items = report.counts
    .map(
      (color: CraftColorCount) =>
        `  <ITEM>\n` +
        `    <ITEMTYPE>P</ITEMTYPE>\n` +
        `    <ITEMID>3024</ITEMID>\n` +
        `    <COLOR>${escapeXml(color.code)}</COLOR>\n` +
        `    <MINQTY>${color.count}</MINQTY>\n` +
        `    <CONDITION>N</CONDITION>\n` +
        `  </ITEM>`,
    )
    .join('\n')
  return `<INVENTORY>\n${items}\n</INVENTORY>\n`
}
