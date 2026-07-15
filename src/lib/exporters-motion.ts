import type { GlyphArtwork } from './glyph-engine'
import { GIFEncoder, applyPalette, quantize } from 'gifenc'
import { drawArtworkToCanvas } from './raster'

// Motion exporters: animated GIF (via gifenc, pure JS) and WebM (via
// MediaRecorder over a captured canvas stream). The pure GIF encode core is
// separated from the DOM rasterization so it can be unit-tested under Node.

// --- GIF -------------------------------------------------------------------

export interface GifFrameInput {
  // Flat RGBA pixel data (length = width * height * 4).
  data: Uint8Array | Uint8ClampedArray
  width: number
  height: number
  // Per-frame on-screen duration in milliseconds.
  delay: number
}

export interface GifEncodeOptions {
  // Quantized palette size, 2-256. gifenc quantizes each frame independently.
  maxColors?: number
  // Loop count: 0 = forever (default), -1 = play once, N = N repeats.
  repeat?: number
}

// Pure GIF encode. Each frame is quantized to its own <=256 color palette,
// reduced to an indexed bitmap, and written with its delay. Returns the full
// GIF89a byte stream. Deterministic and DOM-free, so it is unit-tested in Node.
export function encodeGifFrames(frames: GifFrameInput[], options: GifEncodeOptions = {}): Uint8Array {
  if (frames.length === 0) throw new Error('encodeGifFrames requires at least one frame')
  const maxColors = Math.min(256, Math.max(2, Math.round(options.maxColors ?? 256)))
  const repeat = options.repeat ?? 0
  const encoder = GIFEncoder()
  frames.forEach((frame, index) => {
    const palette = quantize(frame.data, maxColors)
    const bitmap = applyPalette(frame.data, palette)
    encoder.writeFrame(bitmap, frame.width, frame.height, {
      palette,
      delay: Math.max(0, Math.round(frame.delay)),
      // The loop extension is written once, tied to the first frame.
      repeat: index === 0 ? repeat : undefined,
    })
  })
  encoder.finish()
  return encoder.bytes()
}

export interface GifExportOptions {
  background: string
  // GIF rasterization scale (default 1 to keep byte size manageable).
  scale?: number
  maxColors?: number
  repeat?: number
}

// Browser-side GIF export: rasterize each rendered frame to a canvas, read back
// its pixels, and hand off to the pure encoder. Every frame must share a grid
// size (guaranteed by the animation pipeline, which renders all frames at one
// settings/source pair). DOM-dependent; verified in the browser.
export function encodeGif(frames: GlyphArtwork[], durations: number[], options: GifExportOptions): Uint8Array {
  if (frames.length === 0) throw new Error('encodeGif requires at least one frame')
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('GIF export is not supported in this browser.')
  const scale = options.scale ?? 1
  const inputs: GifFrameInput[] = frames.map((artwork, index) => {
    drawArtworkToCanvas(artwork, context, { background: options.background, scale })
    const image = context.getImageData(0, 0, canvas.width, canvas.height)
    return { data: image.data, width: canvas.width, height: canvas.height, delay: durations[index] ?? 100 }
  })
  return encodeGifFrames(inputs, { maxColors: options.maxColors, repeat: options.repeat })
}

// --- WebM ------------------------------------------------------------------

export function isWebmRecordingSupported(): boolean {
  return typeof MediaRecorder !== 'undefined'
    && typeof HTMLCanvasElement !== 'undefined'
    && typeof HTMLCanvasElement.prototype.captureStream === 'function'
}

// First supported WebM codec, preferring VP9 then VP8, then a generic WebM.
export function pickWebmMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return null
  const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type
  }
  return null
}

export interface WebmRecordOptions {
  frames: GlyphArtwork[]
  durations: number[]
  background: string
  scale?: number
  onProgress?: (frameIndex: number, total: number) => void
}

// Record a rendered animation to a WebM blob. A frozen 0-fps capture stream is
// advanced manually: each frame is painted, pushed with requestFrame, and held
// for its own duration, giving deterministic pacing that matches the source.
export function recordWebm(options: WebmRecordOptions): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (!isWebmRecordingSupported()) {
      reject(new Error('WebM recording is not supported in this browser.'))
      return
    }
    const mimeType = pickWebmMimeType()
    if (!mimeType) {
      reject(new Error('No supported WebM codec is available in this browser.'))
      return
    }
    const { frames, durations, background } = options
    if (frames.length === 0) {
      reject(new Error('No frames to record.'))
      return
    }
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) {
      reject(new Error('Canvas recording is not supported in this browser.'))
      return
    }
    const scale = options.scale ?? 2
    // Paint the first frame before capturing so the stream starts with a size.
    drawArtworkToCanvas(frames[0], context, { background, scale })
    const stream = canvas.captureStream(0)
    const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack
    let recorder: MediaRecorder
    try {
      recorder = new MediaRecorder(stream, { mimeType })
    } catch {
      reject(new Error('WebM recording could not start in this browser.'))
      return
    }
    const chunks: BlobPart[] = []
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data)
    }
    recorder.onerror = () => reject(new Error('WebM recording failed.'))
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }))
    recorder.start()

    let index = 0
    const advance = () => {
      if (index >= frames.length) {
        // Hold the final frame briefly so the recorder captures it, then stop.
        const tail = Math.max(40, Math.round(durations[frames.length - 1] ?? 100))
        window.setTimeout(() => recorder.state !== 'inactive' && recorder.stop(), tail)
        return
      }
      drawArtworkToCanvas(frames[index], context, { background, scale })
      track.requestFrame?.()
      options.onProgress?.(index, frames.length)
      const delay = Math.max(20, Math.round(durations[index] ?? 100))
      index += 1
      window.setTimeout(advance, delay)
    }
    advance()
  })
}
