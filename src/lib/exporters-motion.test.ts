import { describe, expect, it } from 'vitest'
import { encodeGifFrames, type GifFrameInput } from './exporters-motion'

// gifenc is pure JS, so the frame-encode core runs headless in Node. These
// tests assert the produced stream is a real GIF89a file of non-trivial size.

function solidFrame(width: number, height: number, rgb: [number, number, number], delay = 100): GifFrameInput {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = rgb[0]
    data[i * 4 + 1] = rgb[1]
    data[i * 4 + 2] = rgb[2]
    data[i * 4 + 3] = 255
  }
  return { data, width, height, delay }
}

// A frame with a few distinct colors so quantization has real work to do.
function gradientFrame(width: number, height: number): GifFrameInput {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      data[i] = Math.round((x / Math.max(1, width - 1)) * 255)
      data[i + 1] = Math.round((y / Math.max(1, height - 1)) * 255)
      data[i + 2] = 128
      data[i + 3] = 255
    }
  }
  return { data, width, height, delay: 80 }
}

const GIF89A = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61] // "GIF89a"

describe('encodeGifFrames', () => {
  it('produces a GIF89a stream from two synthetic frames', () => {
    const bytes = encodeGifFrames([
      solidFrame(8, 8, [220, 40, 40]),
      solidFrame(8, 8, [40, 80, 220]),
    ])
    expect(bytes).toBeInstanceOf(Uint8Array)
    expect([...bytes.slice(0, 6)]).toEqual(GIF89A)
    // Trailer byte of a valid GIF stream.
    expect(bytes[bytes.length - 1]).toBe(0x3b)
    // Two 8x8 frames are far more than a header's worth of bytes.
    expect(bytes.length).toBeGreaterThan(64)
  })

  it('encodes a multi-color gradient frame', () => {
    const bytes = encodeGifFrames([gradientFrame(16, 16)], { maxColors: 64 })
    expect([...bytes.slice(0, 6)]).toEqual(GIF89A)
    expect(bytes.length).toBeGreaterThan(64)
  })

  it('throws on an empty frame list', () => {
    expect(() => encodeGifFrames([])).toThrow()
  })
})
