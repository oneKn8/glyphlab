import type { RenderSettings, Sample } from './types'
import { clamp } from './color'

const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

export function ditherLuminance(samples: Sample[][], settings: RenderSettings, levels: number) {
  const values = samples.map((row) => row.map((sample) => sample.luminance))
  const dither = settings.mode === 'illusion' && settings.dither === 'none' ? 'bayer' : settings.dither
  if (dither === 'bayer') {
    return values.map((row, y) => row.map((value, x) => {
      const offset = (BAYER_4[y % 4][x % 4] / 16 - 0.5) / Math.max(2, levels - 1)
      return clamp(value + offset)
    }))
  }
  if (dither !== 'floyd') return values

  const step = 1 / Math.max(1, levels - 1)
  for (let y = 0; y < values.length; y += 1) {
    for (let x = 0; x < values[y].length; x += 1) {
      const oldValue = clamp(values[y][x])
      const nextValue = Math.round(oldValue / step) * step
      const error = oldValue - nextValue
      values[y][x] = clamp(nextValue)
      if (x + 1 < values[y].length) values[y][x + 1] += error * 7 / 16
      if (y + 1 < values.length) {
        if (x > 0) values[y + 1][x - 1] += error * 3 / 16
        values[y + 1][x] += error * 5 / 16
        if (x + 1 < values[y].length) values[y + 1][x + 1] += error / 16
      }
    }
  }
  return values
}
