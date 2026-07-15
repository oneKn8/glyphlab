import { describe, expect, it } from 'vitest'
import { buildBrickLinkXml, buildMcFunction, buildPatternChart } from './exporters-craft'

// Local structural fixtures matching the SHARED CONTRACT (craft.ts CraftReport /
// CraftColorCount, and GlyphArtwork.craft). Those modules are built in parallel;
// the exporter imports their types type-only, so these duck-typed fixtures are
// what the functions actually receive at runtime.

interface FixtureColor {
  name: string
  code: string
  hex: string
}

interface FixtureCount extends FixtureColor {
  count: number
}

interface FixtureReport {
  craft: 'lego' | 'perler' | 'stitch' | 'knit' | 'mc'
  columns: number
  rows: number
  totalCells: number
  counts: FixtureCount[]
  physical: { widthMm: number; heightMm: number; label: string }
}

interface FixtureArtwork {
  rows: Array<Array<{ char: string; color: string; luminance: number }>>
  text: string
  columns: number
  rowCount: number
  sourceAspect: number
  craft: FixtureReport
}

// Build an artwork+report from a palette and a per-cell index assignment. Counts
// are tallied from the actual grid (desc by count, used colors only) so the BOM
// invariant (sum of counts == columns*rows) always holds by construction.
function makeFixture(
  craft: FixtureReport['craft'],
  palette: FixtureColor[],
  columns: number,
  rows: number,
  assign: (r: number, c: number) => number,
  label = 'test size',
): FixtureArtwork {
  const tally = new Map<number, number>()
  const grid: FixtureArtwork['rows'] = []
  for (let r = 0; r < rows; r++) {
    const row: FixtureArtwork['rows'][number] = []
    for (let c = 0; c < columns; c++) {
      const idx = assign(r, c) % palette.length
      tally.set(idx, (tally.get(idx) ?? 0) + 1)
      row.push({ char: '█', color: palette[idx].hex, luminance: 0.5 })
    }
    grid.push(row)
  }
  const counts: FixtureCount[] = [...tally.entries()]
    .map(([idx, count]) => ({ ...palette[idx], count }))
    .sort((a, b) => b.count - a.count)
  return {
    rows: grid,
    text: '',
    columns,
    rowCount: rows,
    sourceAspect: 1,
    craft: { craft, columns, rows, totalCells: columns * rows, counts, physical: { widthMm: 100, heightMm: 100, label } },
  }
}

const STITCH_PALETTE: FixtureColor[] = [
  { name: 'Black', code: '310', hex: '#000000' },
  { name: 'Red', code: '321', hex: '#C72B3B' },
  { name: 'Royal Blue', code: '797', hex: '#13477D' },
  { name: 'Canary Bright', code: '973', hex: '#FFE300' },
  { name: 'Snow White', code: 'B5200', hex: '#FFFFFF' },
]

const LEGO_PALETTE: FixtureColor[] = [
  { name: 'Red', code: '5', hex: '#C91A09' },
  { name: 'Black', code: '11', hex: '#05131D' },
  { name: 'White', code: '1', hex: '#FFFFFF' },
]

const MC_PALETTE: FixtureColor[] = [
  { name: 'Red', code: 'minecraft:red_wool', hex: '#993333' },
  { name: 'Blue', code: 'minecraft:blue_wool', hex: '#334CB2' },
  { name: 'Black', code: 'minecraft:black_wool', hex: '#191919' },
]

const KNIT_PALETTE: FixtureColor[] = [
  { name: 'White', code: 'White', hex: '#FFFFFF' },
  { name: 'Black', code: 'Black', hex: '#000000' },
  { name: 'Teal', code: 'Teal', hex: '#008080' },
]

// N distinct fake DMC-style flosses, to exercise symbolFor past its 45 singles.
function distinctStitchPalette(n: number): FixtureColor[] {
  return Array.from({ length: n }, (_, i) => ({
    name: `Color ${i}`,
    code: `C${i}`,
    hex: `#${i.toString(16).padStart(6, '0')}`,
  }))
}

// 22 wide so the column ruler emits both 10 and 20; 14 rows for a 10 ruler line.
function stitchFixture() {
  return makeFixture('stitch', STITCH_PALETTE, 22, 14, (r, c) => (r + c) % STITCH_PALETTE.length, '1.6 x 1.0 in on 14ct aida')
}

describe('buildPatternChart (HTML)', () => {
  const html = buildPatternChart(stitchFixture() as never, { format: 'html' })

  it('contains ruler numbers 10 and 20', () => {
    expect(html).toContain('>10<')
    expect(html).toContain('>20<')
  })

  it('has one legend row per used color', () => {
    const rowCount = (html.match(/class="legend-row"/g) ?? []).length
    const used = stitchFixture().craft.counts.length
    expect(rowCount).toBe(used)
  })

  it('includes the physical size string', () => {
    expect(html).toContain('1.6 x 1.0 in on 14ct aida')
    expect(html).toContain('308 pieces')
  })

  it('assigns a distinct symbol per color (stitch)', () => {
    const symbols = [...html.matchAll(/class="sym">([^<]+)</g)].map((m) => m[1])
    expect(symbols.length).toBe(stitchFixture().craft.counts.length)
    expect(new Set(symbols).size).toBe(symbols.length)
  })

  it('keeps every symbol distinct past the 45 singles (no index % 45 collision)', () => {
    // 120 colors, one per cell: color 45 and color 90 used to both collapse to
    // the doubled glyph 'XX'; the band+base pairing must keep all 120 distinct.
    const n = 120
    const cols = 24
    const rows = 5
    const fixture = makeFixture('stitch', distinctStitchPalette(n), cols, rows, (r, c) => r * cols + c)
    expect(fixture.craft.counts.length).toBe(n)
    const wide = buildPatternChart(fixture as never, { format: 'html' })
    const symbols = [...wide.matchAll(/class="sym">([^<]+)</g)].map((m) => m[1])
    expect(symbols.length).toBe(n)
    expect(new Set(symbols).size).toBe(n)
  })

  it('draws knit chart cells wider than tall, and other crafts square', () => {
    const knit = buildPatternChart(
      makeFixture('knit', KNIT_PALETTE, 6, 6, (r, c) => (r + c) % KNIT_PALETTE.length) as never,
      { format: 'svg' },
    )
    const km = knit.match(/<rect x="26" y="26" width="([\d.]+)" height="([\d.]+)"/)
    expect(km).not.toBeNull()
    expect(Number(km![1])).toBeGreaterThan(Number(km![2]))

    const lego = buildPatternChart(
      makeFixture('lego', LEGO_PALETTE, 6, 6, (r, c) => (r + c) % LEGO_PALETTE.length) as never,
      { format: 'svg' },
    )
    const lm = lego.match(/<rect x="26" y="26" width="([\d.]+)" height="([\d.]+)"/)
    expect(lm).not.toBeNull()
    expect(Number(lm![1])).toBe(Number(lm![2]))
  })

  it('embeds a print stylesheet', () => {
    expect(html).toContain('@media print')
  })

  it('references no external resources', () => {
    expect(html).not.toContain('http://')
    expect(html).not.toContain('https://')
    expect(html).not.toContain('<link')
    expect(html).not.toContain('src=')
  })

  it('renders colored cells for a non-stitch craft without symbols', () => {
    const legoHtml = buildPatternChart(
      makeFixture('lego', LEGO_PALETTE, 12, 12, (r, c) => (r + c) % LEGO_PALETTE.length) as never,
      { format: 'html' },
    )
    expect(legoHtml).not.toContain('class="sym"')
    expect((legoHtml.match(/class="legend-row"/g) ?? []).length).toBe(3)
  })

  it('throws without a craft report', () => {
    const bare = { rows: [], text: '', columns: 0, rowCount: 0, sourceAspect: 1 }
    expect(() => buildPatternChart(bare as never, { format: 'html' })).toThrow(/craft report/)
  })
})

describe('buildPatternChart (SVG)', () => {
  const svg = buildPatternChart(stitchFixture() as never, { format: 'svg' })

  it('is a standalone svg with a viewBox', () => {
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).toContain('viewBox=')
  })

  it('has structurally balanced tags', () => {
    const open = (svg.match(/<svg/g) ?? []).length
    const close = (svg.match(/<\/svg>/g) ?? []).length
    expect(open).toBe(close)
    const textOpen = (svg.match(/<text/g) ?? []).length
    const textClose = (svg.match(/<\/text>/g) ?? []).length
    expect(textOpen).toBe(textClose)
    const rects = (svg.match(/<rect/g) ?? []).length
    const rectClose = (svg.match(/<\/rect>/g) ?? []).length
    expect(rects).toBe(rectClose)
  })

  it('draws ruler numbers 10 and 20', () => {
    expect(svg).toContain('>10</text>')
    expect(svg).toContain('>20</text>')
  })
})

describe('buildMcFunction', () => {
  it('emits one setblock per cell plus header comments', () => {
    const fixture = makeFixture('mc', MC_PALETTE, 8, 6, (r, c) => (r + c) % MC_PALETTE.length)
    const out = buildMcFunction(fixture as never)
    const lines = out.trimEnd().split('\n')
    const setblocks = lines.filter((l) => l.startsWith('setblock '))
    const comments = lines.filter((l) => l.startsWith('#'))
    expect(setblocks.length).toBe(48)
    expect(lines.length).toBe(48 + comments.length)
  })

  it('uses only block ids from the fixture set', () => {
    const fixture = makeFixture('mc', MC_PALETTE, 8, 6, (r, c) => (r + c) % MC_PALETTE.length)
    const out = buildMcFunction(fixture as never)
    const ids = new Set(MC_PALETTE.map((p) => p.code))
    for (const line of out.split('\n').filter((l) => l.startsWith('setblock '))) {
      const id = line.split(' ').pop() as string
      expect(ids.has(id)).toBe(true)
    }
  })

  it('centers columns and reads upright', () => {
    const fixture = makeFixture('mc', MC_PALETTE, 4, 3, () => 0)
    const out = buildMcFunction(fixture as never)
    // 4 cols -> halfCols 2 -> dx ranges -2..1; top row (r=0) -> dy=rows=3.
    expect(out).toContain('setblock ~-2 ~3 ~ ')
    expect(out).toContain('setblock ~1 ~1 ~ ')
  })

  it('throws when columns exceed the cap (impossible via the UI)', () => {
    const big = { columns: 97, rows: 97, totalCells: 97 * 97, counts: [], physical: { widthMm: 0, heightMm: 0, label: '' }, craft: 'mc' as const }
    const artwork = { rows: [], text: '', columns: 97, rowCount: 97, sourceAspect: 1, craft: big }
    expect(() => buildMcFunction(artwork as never)).toThrow(/96x96/)
  })

  it('truncates an over-tall pattern to the row cap with an honest note, not a throw', () => {
    // Reachable case: columns are capped at 96 by the settings guard, but a tall
    // image drives rows past 96. Rather than refuse the export the user reached
    // with the only size control, emit the top 96 rows and say so.
    const cols = 10
    const rows = 120
    const fixture = makeFixture('mc', MC_PALETTE, cols, rows, (r, c) => (r + c) % MC_PALETTE.length)
    let out = ''
    expect(() => { out = buildMcFunction(fixture as never) }).not.toThrow()
    const setblocks = out.split('\n').filter((l) => l.startsWith('setblock '))
    expect(setblocks.length).toBe(cols * 96)
    expect(out).toContain('cropped to the top')
    // The cropped block sits upright on the ground: top row at dy = 96, bottom
    // emitted row at dy = 1.
    expect(out).toContain('~96 ~')
    expect(out).toContain('~1 ~')
  })

  it('throws for a non-mc craft', () => {
    const fixture = makeFixture('lego', LEGO_PALETTE, 4, 4, () => 0)
    expect(() => buildMcFunction(fixture as never)).toThrow(/Minecraft/)
  })
})

describe('buildBrickLinkXml', () => {
  const fixture = makeFixture('lego', LEGO_PALETTE, 10, 10, (r, c) => (r + c) % LEGO_PALETTE.length)

  it('has an INVENTORY root and one ITEM per used color', () => {
    const xml = buildBrickLinkXml(fixture.craft as never)
    expect(xml.trim().startsWith('<INVENTORY>')).toBe(true)
    expect(xml.trim().endsWith('</INVENTORY>')).toBe(true)
    const items = (xml.match(/<ITEM>/g) ?? []).length
    expect(items).toBe(fixture.craft.counts.length)
    expect(xml).toContain('<ITEMTYPE>P</ITEMTYPE>')
    expect(xml).toContain('<ITEMID>3024</ITEMID>')
    expect(xml).toContain('<CONDITION>N</CONDITION>')
  })

  it('MINQTY values sum to the total cell count', () => {
    const xml = buildBrickLinkXml(fixture.craft as never)
    const sum = [...xml.matchAll(/<MINQTY>(\d+)<\/MINQTY>/g)].reduce((acc, m) => acc + Number(m[1]), 0)
    expect(sum).toBe(fixture.craft.totalCells)
    expect(sum).toBe(100)
  })

  it('XML-escapes the color code', () => {
    const report: FixtureReport = {
      craft: 'lego',
      columns: 2,
      rows: 1,
      totalCells: 2,
      counts: [{ name: 'X', code: '5&6', hex: '#000000', count: 2 }],
      physical: { widthMm: 0, heightMm: 0, label: '' },
    }
    const xml = buildBrickLinkXml(report as never)
    expect(xml).toContain('<COLOR>5&amp;6</COLOR>')
    expect(xml).not.toContain('5&6')
  })

  it('throws for a non-lego craft', () => {
    const mc = makeFixture('mc', MC_PALETTE, 4, 4, () => 0)
    expect(() => buildBrickLinkXml(mc.craft as never)).toThrow(/LEGO/)
  })
})
