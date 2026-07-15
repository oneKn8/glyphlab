import { fitWithin, type GlyphAnimation } from '../animation'

// Animated image ingest (GIF / animated WebP / APNG) via the WebCodecs
// ImageDecoder. Chromium and Firefox support it; Safari does not, so callers
// must feature-detect and fall back to the single-frame still path.

export const MAX_ANIMATION_FRAMES = 240
export const MAX_ANIMATION_BYTES = 20 * 1024 * 1024
export const SOURCE_MAX_SIDE = 1400
const DEFAULT_FRAME_MS = 100

export function isAnimatedIngestSupported(): boolean {
  return typeof window !== 'undefined' && 'ImageDecoder' in window
}

// VideoFrame.duration is microseconds and may be null/0 for stills or malformed
// frames; fall back to a steady 100ms so playback never stalls on a zero.
export function frameDurationMs(microseconds: number | null): number {
  if (typeof microseconds === 'number' && microseconds > 0) {
    return Math.max(1, Math.round(microseconds / 1000))
  }
  return DEFAULT_FRAME_MS
}

export function cappedFrameCount(total: number, cap = MAX_ANIMATION_FRAMES): number {
  if (!Number.isFinite(total) || total < 1) return 1
  return Math.min(cap, Math.floor(total))
}

export async function decodeAnimatedImage(file: File): Promise<GlyphAnimation> {
  // Cap before touching arrayBuffer/ImageDecoder: a 250 MB GIF would otherwise
  // buffer the whole file and decode hundreds of full-resolution frames into
  // memory. Mirrors the still-image guard in still.ts.
  if (file.size > MAX_ANIMATION_BYTES) throw new Error('That animation is over 20 MB. Choose a smaller file.')
  if (!isAnimatedIngestSupported()) {
    throw new Error('This browser cannot decode animated images. The first frame will be used instead.')
  }

  const data = await file.arrayBuffer()
  const decoder = new ImageDecoder({ type: file.type, data })
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Your browser could not open the image canvas.')

  try {
    await decoder.tracks.ready
    const track = decoder.tracks.selectedTrack
    const count = cappedFrameCount(track ? track.frameCount : 1)
    const sourceFrames: ImageData[] = []
    const durations: number[] = []

    for (let index = 0; index < count; index += 1) {
      const { image } = await decoder.decode({ frameIndex: index, completeFramesOnly: true })
      try {
        const { width, height } = fitWithin(image.displayWidth, image.displayHeight, SOURCE_MAX_SIDE)
        canvas.width = width
        canvas.height = height
        context.drawImage(image, 0, 0, width, height)
        sourceFrames.push(context.getImageData(0, 0, width, height))
        durations.push(frameDurationMs(image.duration))
      } finally {
        image.close()
      }
    }

    return { sourceFrames, durations }
  } finally {
    decoder.close()
  }
}
