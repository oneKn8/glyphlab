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
// How close currentTime must be to the requested time to count as already
// there. Seeking to (essentially) the current position never fires 'seeked' in
// some browsers, so we resolve on the next tick instead of waiting for an event
// that will not come (the seek-to-0 hang on the very first frame).
export const SEEK_EPSILON = 0.01
// How long to force a probe seek when duration reports non-finite (streamed or
// fragmented files, including our own WebM exports) before giving up.
const DURATION_PROBE_TIMEOUT_MS = 3_000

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

// True when the element's currentTime is already at (within an epsilon of) the
// requested seek target.
export function isAtTime(currentTime: number, target: number): boolean {
  return Math.abs(currentTime - target) < SEEK_EPSILON
}

// True when a reported duration is unusable for frame planning (Infinity or NaN
// from a streamed/fragmented file) and must be resolved by a probe seek.
export function needsDurationProbe(duration: number): boolean {
  return !Number.isFinite(duration) || duration <= 0
}

function loadMetadata(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const onError = () => reject(new Error('That video could not be decoded. Try a different file.'))
    video.addEventListener('loadeddata', () => resolve(), { once: true })
    video.addEventListener('error', onError, { once: true })
  })
}

function nextTick(callback: () => void): void {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => callback())
  else queueMicrotask(callback)
}

function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve, reject) => {
    // Already at the target: 'seeked' will not fire, so settle on the next tick
    // (giving the element a beat) rather than hanging until the timeout.
    if (isAtTime(video.currentTime, time)) {
      nextTick(resolve)
      return
    }
    const timer = window.setTimeout(() => reject(new Error('Timed out reading a video frame.')), SEEK_TIMEOUT_MS)
    const onSeeked = () => {
      window.clearTimeout(timer)
      resolve()
    }
    video.addEventListener('seeked', onSeeked, { once: true })
    video.currentTime = time
  })
}

// Some containers report duration as Infinity/NaN until the element is forced to
// the end. Seeking far past the end makes the browser compute the real duration,
// delivered via 'durationchange'/'seeked'; we then seek back to the start so
// frame extraction begins at 0. Returns 0 if it stays unresolved.
async function resolveDuration(video: HTMLVideoElement): Promise<number> {
  if (!needsDurationProbe(video.duration)) return video.duration

  await new Promise<void>((resolve) => {
    let settled = false
    let timer = 0
    const finish = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      video.removeEventListener('durationchange', onChange)
      video.removeEventListener('seeked', onSeeked)
      resolve()
    }
    const onChange = () => {
      if (!needsDurationProbe(video.duration)) finish()
    }
    const onSeeked = () => finish()
    timer = window.setTimeout(finish, DURATION_PROBE_TIMEOUT_MS)
    video.addEventListener('durationchange', onChange)
    video.addEventListener('seeked', onSeeked)
    video.currentTime = 1e7
  })

  const resolved = needsDurationProbe(video.duration) ? 0 : video.duration
  await seekTo(video, 0)
  return resolved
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
    const duration = await resolveDuration(video)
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
