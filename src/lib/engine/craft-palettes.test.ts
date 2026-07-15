import { describe, expect, it } from 'vitest'
import { CRAFT_IDS } from './types'
import { CRAFT_PALETTES } from './craft-palettes'

const HEX6 = /^#[0-9A-Fa-f]{6}$/

describe('CRAFT_PALETTES', () => {
  it('defines a palette for every craft id', () => {
    expect(Object.keys(CRAFT_PALETTES).sort()).toEqual([...CRAFT_IDS].sort())
  })

  it('gives every color a name, a code and a valid 6-digit hex', () => {
    for (const craft of CRAFT_IDS) {
      for (const color of CRAFT_PALETTES[craft].colors) {
        expect(color.name.length).toBeGreaterThan(0)
        expect(color.code.length).toBeGreaterThan(0)
        expect(color.hex).toMatch(HEX6)
      }
    }
  })

  it('carries the verified palette sizes', () => {
    // Counts are the researched dataset sizes. perler is 50 (the full verified
    // set), not the 48 the addendum rounded to. mc is 16 wool + 16 terracotta =
    // 32: concrete is dropped because it shares wool's map color (see below).
    expect(CRAFT_PALETTES.lego.colors.length).toBe(45)
    expect(CRAFT_PALETTES.perler.colors.length).toBe(50)
    expect(CRAFT_PALETTES.stitch.colors.length).toBe(125)
    expect(CRAFT_PALETTES.knit.colors.length).toBe(26)
    expect(CRAFT_PALETTES.mc.colors.length).toBe(32)
  })

  it('uses unique codes within each palette so bill-of-materials tallies never merge two colors', () => {
    for (const craft of CRAFT_IDS) {
      const codes = CRAFT_PALETTES[craft].colors.map((c) => c.code)
      expect(new Set(codes).size).toBe(codes.length)
    }
  })

  it('gives Minecraft only reachable, distinct map colors (no wool/concrete hex twins)', () => {
    // Concrete was removed because every concrete block shared a byte-identical
    // map color with its same-dye wool block, so a nearest-color match could
    // never pick it. What remains (wool + terracotta) must be hex-distinct, or a
    // block would again be unreachable in the render, BOM and mcfunction.
    const hexes = CRAFT_PALETTES.mc.colors.map((c) => c.hex.toLowerCase())
    expect(new Set(hexes).size).toBe(hexes.length)
    expect(CRAFT_PALETTES.mc.colors.some((c) => c.code.includes('concrete'))).toBe(false)
  })

  it('carries the craft-specific physical metadata', () => {
    expect(CRAFT_PALETTES.lego.cellMm).toBe(8.0)
    expect(CRAFT_PALETTES.lego.unit).toBe('plates')
    expect(CRAFT_PALETTES.perler.cellMm).toBe(5.0)
    expect(CRAFT_PALETTES.perler.unit).toBe('beads')
    expect(CRAFT_PALETTES.perler.boardSize).toBe(29)
    expect(CRAFT_PALETTES.stitch.cellMm).toBeNull()
    expect(CRAFT_PALETTES.stitch.aidaCounts).toEqual([11, 14, 16, 18])
    expect(CRAFT_PALETTES.knit.cellMm).toBeNull()
    expect(CRAFT_PALETTES.knit.stitchAspect).toBe(0.78)
    expect(CRAFT_PALETTES.mc.cellMm).toBeNull()
    expect(CRAFT_PALETTES.mc.unit).toBe('blocks')
  })

  it('gives cross-stitch 45 distinct single-character ASCII chart symbols', () => {
    const symbols = CRAFT_PALETTES.stitch.symbols
    expect(symbols).toBeDefined()
    expect(symbols!.length).toBe(45)
    expect(new Set(symbols).size).toBe(45)
    for (const symbol of symbols!) {
      expect(symbol.length).toBe(1)
      const code = symbol.codePointAt(0)!
      expect(code).toBeGreaterThanOrEqual(0x21)
      expect(code).toBeLessThanOrEqual(0x7e)
    }
  })

  it('uses the documented code semantics per craft', () => {
    // lego code = BrickLink color id (numeric string)
    expect(CRAFT_PALETTES.lego.colors.every((c) => /^\d+$/.test(c.code))).toBe(true)
    // mc code = flattened block id
    expect(CRAFT_PALETTES.mc.colors.every((c) => c.code.startsWith('minecraft:'))).toBe(true)
    // knit code = the shade name itself
    expect(CRAFT_PALETTES.knit.colors.every((c) => c.code === c.name)).toBe(true)
    // stitch includes DMC's non-numeric optical-white / white / ecru codes
    const stitchCodes = CRAFT_PALETTES.stitch.colors.map((c) => c.code)
    expect(stitchCodes).toContain('B5200')
    expect(stitchCodes).toContain('Blanc')
    expect(stitchCodes).toContain('Ecru')
    expect(stitchCodes).toContain('310')
  })
})
