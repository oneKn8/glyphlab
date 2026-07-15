import { fitWithin, type GlyphAnimation } from '../animation'

// Video file ingest. Frames are extracted deterministically by stepping
// currentTime and awaiting `seeked` (not by playing in real time), so the same
// file always yields the same frames regardless of machine speed. The element
// is muted and never played, so no audio is decoded or emitted.

export const MAX_VIDEO_FRAMES = 240
export const MAX_VIDEO_BYTES = 80 * 1024 * 1024
export const DEFAULT_VIDEO_FPS = 8
export const MAX_VIDEO_FPS = 15
const SOURCE_MAX_SIDE = 1400
const SEEK_TIMEOUT_MS = 10_000

export interface VideoExtractOptions {
  fps?: number
  maxFrames?: number
  onProgress?: (completed: number, total: number) => void
}

export function clampFps(fps: number): number {
  if (!Number.isFinite(fps) || fps < 1) return 1
  return Math.min(MAX_VIDEO_FPS, Math.round(fps))
}

// How many frames to pull from a clip of `durationSeconds` at `fps`, capped.
export function plannedFrameCount(durationSeconds: number, fps: number, cap = MAX_VIDEO_FRAMES): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 1
  const count = Math.floor(durationSeconds * fps)
  return Math.min(cap, Math.max(1, count))
}

function loadMetadata(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const onError = () => reject(new Error('That video could not be decoded. Try a different file.'))
    video.addEventListener('loadeddata', () => resolve(), { once: true })
    video.addEventListener('error', onError, { once: true })
  })
}

function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('Timed out reading a video frame.')), SEEK_TIMEOUT_MS)
    const onSeeked = () => {
      window.clearTimeout(timer)
      resolve()
    }
    video.addEventListener('seeked', onSeeked, { once: true })
    video.currentTime = time
  })
}

export async function extractVideoFrames(file: File, options: VideoExtractOptions = {}): Promise<GlyphAnimation> {
  if (!file.type.startsWith('video/')) throw new Error('Choose a video file such as MP4 or WebM.')
  if (file.size > MAX_VIDEO_BYTES) throw new Error('That video is over 80 MB. Choose a smaller or shorter clip.')

  const fps = clampFps(options.fps ?? DEFAULT_VIDEO_FPS)
  const cap = options.maxFrames ?? MAX_VIDEO_FRAMES
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = url

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) {
    URL.revokeObjectURL(url)
    throw new Error('Your browser could not open the video canvas.')
  }

  try {
    await loadMetadata(video)
    const duration = video.duration
    const total = plannedFrameCount(duration, fps, cap)
    const step = 1 / fps
    const frameMs = Math.round(1000 / fps)
    const { width, height } = fitWithin(video.videoWidth, video.videoHeight, SOURCE_MAX_SIDE)
    canvas.width = width
    canvas.height = height

    const sourceFrames: ImageData[] = []
    const durations: number[] = []

    for (let index = 0; index < total; index += 1) {
      const time = Math.min(index * step, Math.max(0, duration - step / 2))
      await seekTo(video, time)
      context.drawImage(video, 0, 0, width, height)
      sourceFrames.push(context.getImageData(0, 0, width, height))
      durations.push(frameMs)
      options.onProgress?.(index + 1, total)
    }

    return { sourceFrames, durations }
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}
