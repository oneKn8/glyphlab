import type { DitherMode, RenderSettings, Sample } from './types'
import { clamp } from './color'

const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

// 16x16 void-and-cluster blue-noise matrix, a permutation of 0..255 (generated
// offline via the Ulichney 1993 void-and-cluster method, sigma 1.9). Threshold
// values are (BLUE_NOISE[y][x] + 0.5) / 256, giving an even, low-clumping screen.
const BLUE_NOISE = [
  [155, 77, 55, 173, 106, 149, 67, 168, 218, 142, 73, 98, 212, 61, 16, 180],
  [207, 37, 126, 22, 192, 39, 252, 83, 122, 20, 184, 116, 33, 194, 145, 104],
  [91, 230, 161, 242, 94, 130, 179, 51, 198, 229, 44, 247, 169, 79, 224, 49],
  [138, 176, 1, 62, 211, 14, 222, 157, 8, 90, 152, 65, 128, 4, 243, 25],
  [189, 71, 111, 196, 146, 117, 76, 102, 238, 137, 26, 182, 220, 96, 158, 119],
  [215, 253, 34, 82, 46, 246, 28, 58, 172, 113, 209, 52, 109, 201, 38, 59],
  [132, 9, 154, 233, 178, 164, 136, 204, 190, 36, 254, 81, 10, 174, 239, 87],
  [167, 206, 97, 125, 219, 12, 89, 226, 3, 72, 159, 231, 141, 66, 148, 18],
  [105, 186, 56, 24, 68, 108, 43, 151, 123, 99, 131, 17, 191, 114, 228, 47],
  [74, 245, 41, 144, 197, 251, 185, 235, 63, 214, 45, 202, 92, 32, 177, 217],
  [156, 118, 213, 170, 80, 129, 19, 163, 29, 181, 244, 165, 57, 250, 127, 7],
  [21, 88, 227, 2, 101, 208, 54, 115, 84, 143, 107, 23, 139, 78, 100, 200],
  [240, 134, 64, 183, 35, 147, 241, 13, 199, 225, 70, 0, 232, 210, 150, 53],
  [166, 31, 112, 249, 160, 75, 221, 93, 171, 42, 124, 193, 175, 110, 40, 187],
  [95, 195, 140, 15, 48, 120, 188, 135, 60, 248, 153, 50, 86, 27, 223, 69],
  [6, 237, 216, 85, 205, 234, 5, 30, 103, 203, 11, 236, 162, 133, 255, 121],
] as const

export const BLUE_NOISE_MATRIX = BLUE_NOISE

interface KernelTap {
  dx: number
  dy: number
  weight: number
}

interface DiffusionKernel {
  divisor: number
  taps: KernelTap[]
}

// Published error-diffusion kernels. Each tap lists an offset from the current
// pixel (dx to the right, dy downward) and its integer weight; the accumulated
// weight over divisor equals the fraction of quantization error propagated.
const DIFFUSION_KERNELS: Record<string, DiffusionKernel> = {
  floyd: {
    divisor: 16,
    taps: [
      { dx: 1, dy: 0, weight: 7 },
      { dx: -1, dy: 1, weight: 3 },
      { dx: 0, dy: 1, weight: 5 },
      { dx: 1, dy: 1, weight: 1 },
    ],
  },
  atkinson: {
    divisor: 8,
    taps: [
      { dx: 1, dy: 0, weight: 1 },
      { dx: 2, dy: 0, weight: 1 },
      { dx: -1, dy: 1, weight: 1 },
      { dx: 0, dy: 1, weight: 1 },
      { dx: 1, dy: 1, weight: 1 },
      { dx: 0, dy: 2, weight: 1 },
    ],
  },
  jarvis: {
    divisor: 48,
    taps: [
      { dx: 1, dy: 0, weight: 7 },
      { dx: 2, dy: 0, weight: 5 },
      { dx: -2, dy: 1, weight: 3 },
      { dx: -1, dy: 1, weight: 5 },
      { dx: 0, dy: 1, weight: 7 },
      { dx: 1, dy: 1, weight: 5 },
      { dx: 2, dy: 1, weight: 3 },
      { dx: -2, dy: 2, weight: 1 },
      { dx: -1, dy: 2, weight: 3 },
      { dx: 0, dy: 2, weight: 5 },
      { dx: 1, dy: 2, weight: 3 },
      { dx: 2, dy: 2, weight: 1 },
    ],
  },
  stucki: {
    divisor: 42,
    taps: [
      { dx: 1, dy: 0, weight: 8 },
      { dx: 2, dy: 0, weight: 4 },
      { dx: -2, dy: 1, weight: 2 },
      { dx: -1, dy: 1, weight: 4 },
      { dx: 0, dy: 1, weight: 8 },
      { dx: 1, dy: 1, weight: 4 },
      { dx: 2, dy: 1, weight: 2 },
      { dx: -2, dy: 2, weight: 1 },
      { dx: -1, dy: 2, weight: 2 },
      { dx: 0, dy: 2, weight: 4 },
      { dx: 1, dy: 2, weight: 2 },
      { dx: 2, dy: 2, weight: 1 },
    ],
  },
  sierra: {
    divisor: 32,
    taps: [
      { dx: 1, dy: 0, weight: 5 },
      { dx: 2, dy: 0, weight: 3 },
      { dx: -2, dy: 1, weight: 2 },
      { dx: -1, dy: 1, weight: 4 },
      { dx: 0, dy: 1, weight: 5 },
      { dx: 1, dy: 1, weight: 4 },
      { dx: 2, dy: 1, weight: 2 },
      { dx: -1, dy: 2, weight: 2 },
      { dx: 0, dy: 2, weight: 3 },
      { dx: 1, dy: 2, weight: 2 },
    ],
  },
  burkes: {
    divisor: 32,
    taps: [
      { dx: 1, dy: 0, weight: 8 },
      { dx: 2, dy: 0, weight: 4 },
      { dx: -2, dy: 1, weight: 2 },
      { dx: -1, dy: 1, weight: 4 },
      { dx: 0, dy: 1, weight: 8 },
      { dx: 1, dy: 1, weight: 4 },
      { dx: 2, dy: 1, weight: 2 },
    ],
  },
}

export const DIFFUSION_MODES = Object.keys(DIFFUSION_KERNELS) as DitherMode[]

function orderedThreshold(
  values: number[][],
  levels: number,
  offsetAt: (x: number, y: number) => number,
) {
  const span = Math.max(2, levels - 1)
  return values.map((row, y) => row.map((value, x) => clamp(value + offsetAt(x, y) / span)))
}

function diffuse(values: number[][], levels: number, kernel: DiffusionKernel, threshold: number) {
  // Two-level output (braille / block subcells) binarizes against the user's
  // threshold so the dot cutoff is actually adjustable under error diffusion.
  // At threshold 0.5 this is identical to Math.round, so the default is a no-op.
  // Multi-level output keeps the uniform quantizer.
  const binary = levels === 2
  const step = 1 / Math.max(1, levels - 1)
  const height = values.length
  for (let y = 0; y < height; y += 1) {
    const width = values[y].length
    for (let x = 0; x < width; x += 1) {
      const oldValue = clamp(values[y][x])
      const nextValue = binary
        ? (oldValue >= threshold ? 1 : 0)
        : Math.round(oldValue / step) * step
      const error = oldValue - nextValue
      values[y][x] = clamp(nextValue)
      for (const tap of kernel.taps) {
        const ny = y + tap.dy
        const nx = x + tap.dx
        if (ny < 0 || ny >= height || nx < 0 || nx >= values[ny].length) continue
        values[ny][nx] += (error * tap.weight) / kernel.divisor
      }
    }
  }
  return values
}

export function ditherLuminance(samples: Sample[][], settings: RenderSettings, levels: number) {
  const values = samples.map((row) => row.map((sample) => sample.luminance))
  const dither = settings.mode === 'illusion' && settings.dither === 'none' ? 'bayer' : settings.dither

  if (dither === 'bayer') {
    return orderedThreshold(values, levels, (x, y) => BAYER_4[y % 4][x % 4] / 16 - 0.5)
  }
  if (dither === 'bluenoise') {
    return orderedThreshold(values, levels, (x, y) => (BLUE_NOISE[y % 16][x % 16] + 0.5) / 256 - 0.5)
  }

  const kernel = DIFFUSION_KERNELS[dither]
  if (!kernel) return values
  return diffuse(values, levels, kernel, settings.threshold)
}
