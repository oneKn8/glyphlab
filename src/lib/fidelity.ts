// Fidelity instrument: how faithfully the rendered glyph art tracks the tone of
// the original source. We take a fresh source sample at the artwork's exact grid
// and settings (read-only reuse of the engine sampler), then Pearson-correlate
// the per-cell source luminance against the artwork's per-cell luminance.
//
// The score is the positive part of that correlation scaled to 0-100: identical
// tone tracking reads 100, an inverted rendering reads ~0, and uncorrelated or
// anti-correlated output reads 0 (no fidelity). Flat inputs, where correlation
// is mathematically undefined, get an explicit defined behavior below.

import type { GlyphArtwork, RenderSettings } from './engine'
import { adjustSamples, createSamples } from './engine'

export interface FidelityResult {
  // 0-100 fidelity score.
  score: number
  // Raw Pearson correlation in [-1, 1], or null when it is undefined (a flat
  // input). Exposed so callers can show honest detail rather than only a score.
  correlation: number | null
  // Short qualitative label for the score.
  label: string
  // True when the score comes from a real correlation; false for the flat-input
  // fallbacks, where the number is a defined convention rather than a measurement.
  meaningful: boolean
  // Number of cells compared.
  cells: number
}

// Below this variance a luminance field is treated as flat (constant).
const FLAT_VARIANCE = 1e-9

function variance(values: number[], mean: number): number {
  let total = 0
  for (const value of values) {
    const delta = value - mean
    total += delta * delta
  }
  return values.length > 0 ? total / values.length : 0
}

// Pearson correlation, or null if either series has (near) zero variance.
export function pearson(a: number[], b: number[]): number | null {
  const n = Math.min(a.length, b.length)
  if (n === 0) return null
  let sumA = 0
  let sumB = 0
  for (let i = 0; i < n; i += 1) {
    sumA += a[i]
    sumB += b[i]
  }
  const meanA = sumA / n
  const meanB = sumB / n
  let cov = 0
  let varA = 0
  let varB = 0
  for (let i = 0; i < n; i += 1) {
    const da = a[i] - meanA
    const db = b[i] - meanB
    cov += da * db
    varA += da * da
    varB += db * db
  }
  if (varA < FLAT_VARIANCE || varB < FLAT_VARIANCE) return null
  const denom = Math.sqrt(varA * varB)
  if (denom === 0) return null
  return cov / denom
}

function labelFor(score: number): string {
  if (score >= 90) return 'Faithful'
  if (score >= 70) return 'Strong'
  if (score >= 50) return 'Fair'
  if (score >= 25) return 'Loose'
  if (score > 0) return 'Weak'
  return 'No correspondence'
}

function flatten(matrix: number[][]): number[] {
  const out: number[] = []
  for (const row of matrix) for (const value of row) out.push(value)
  return out
}

// Fresh source luminance at the artwork's exact grid and settings. Sampling at
// the artwork's own dimensions keeps the two matrices aligned regardless of
// which renderer (density, braille, emoji, ...) produced the art.
//
// Invert is forced OFF for the reference so the score stays honest under
// inversion: the reference tracks the true source tone, so an inverted render
// anti-correlates and scores ~0. If invert were applied to both sides they would
// still correlate and an inverted render would falsely read as faithful. All
// other tone controls (contrast, gamma, brightness, ...) are kept so the score
// measures the renderer's fidelity, not the effect of tone tweaks.
function sourceLuminance(source: ImageData, artwork: GlyphArtwork, settings: RenderSettings): number[][] {
  const columns = artwork.columns
  const rows = artwork.rowCount
  if (columns === 0 || rows === 0) return []
  const reference = settings.invert ? { ...settings, invert: false } : settings
  const samples = adjustSamples(createSamples(source, columns, rows, reference), reference)
  return samples.map((row) => row.map((sample) => sample.luminance))
}

function artworkLuminance(artwork: GlyphArtwork): number[][] {
  return artwork.rows.map((row) => row.map((cell) => cell.luminance))
}

export function computeFidelity(
  artwork: GlyphArtwork,
  source: ImageData,
  settings: RenderSettings,
): FidelityResult {
  const artLum = flatten(artworkLuminance(artwork))
  const srcLum = flatten(sourceLuminance(source, artwork, settings))
  const cells = Math.min(artLum.length, srcLum.length)

  if (cells === 0) {
    return { score: 0, correlation: null, label: 'No correspondence', meaningful: false, cells: 0 }
  }

  const correlation = pearson(srcLum, artLum)

  if (correlation === null) {
    // Undefined correlation: at least one field is flat. Defined behavior:
    // if BOTH are flat the art faithfully represents a flat source (score 100);
    // if only one is flat the art either invented or discarded all structure,
    // which is a total fidelity failure (score 0). Neither is a real measurement.
    const srcMean = srcLum.reduce((sum, v) => sum + v, 0) / srcLum.length
    const artMean = artLum.reduce((sum, v) => sum + v, 0) / artLum.length
    const srcFlat = variance(srcLum, srcMean) < FLAT_VARIANCE
    const artFlat = variance(artLum, artMean) < FLAT_VARIANCE
    const bothFlat = srcFlat && artFlat
    return {
      score: bothFlat ? 100 : 0,
      correlation: null,
      label: bothFlat ? 'Faithful (flat)' : 'No correspondence',
      meaningful: false,
      cells,
    }
  }

  const score = Math.round(Math.max(0, Math.min(1, correlation)) * 100)
  return { score, correlation, label: labelFor(score), meaningful: true, cells }
}
