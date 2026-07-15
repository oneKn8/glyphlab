// Live camera source. Frames are sampled from a getUserMedia stream into an
// offscreen canvas on requestAnimationFrame, mirrored horizontally so the feed
// reads like a mirror. Every frame stays on the device: nothing is uploaded,
// and stop() releases all media tracks so the camera indicator turns off.

// Columns are capped lower than file sources during live capture so the
// per-frame render stays inside a rAF budget. The UI reads this to clamp its
// slider while the camera is active.
export const LIVE_COLUMN_CAP = 100

const DEFAULT_SAMPLE_WIDTH = 480

export type CameraState = 'idle' | 'requesting' | 'active' | 'denied' | 'unavailable'

export interface CameraCallbacks {
  onFrame?: (imageData: ImageData) => void
  onStateChange?: (state: CameraState) => void
  onError?: (message: string) => void
}

// Sampling resolution for the offscreen canvas: source aspect preserved,
// longer-than-`maxWidth` widths scaled down, minimum 1x1.
export function cameraSampleSize(sourceWidth: number, sourceHeight: number, maxWidth = DEFAULT_SAMPLE_WIDTH): { width: number; height: number } {
  if (sourceWidth <= 0 || sourceHeight <= 0) return { width: maxWidth, height: Math.round(maxWidth * 0.75) }
  const scale = sourceWidth > maxWidth ? maxWidth / sourceWidth : 1
  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  }
}

export function isCameraSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
}

// A pending start() must be abandoned when the manager was stopped (its
// generation token bumped) or otherwise left the 'requesting' state before an
// async acquire (getUserMedia / video.play) resolved. Pure so the cancellation
// decision can be unit-tested without a DOM.
export function shouldAbortStart(capturedGeneration: number, currentGeneration: number, currentState: CameraState): boolean {
  return capturedGeneration !== currentGeneration || currentState !== 'requesting'
}

// Stop every track on a stream so the OS camera indicator turns off. Not pure
// (calls track.stop), but a trivial shared teardown used by both the abort
// paths and stop().
function releaseStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop()
}

export class CameraManager {
  private state: CameraState = 'idle'
  private stream: MediaStream | null = null
  private video: HTMLVideoElement | null = null
  private canvas: HTMLCanvasElement | null = null
  private context: CanvasRenderingContext2D | null = null
  private rafId = 0
  private target: { width: number; height: number } | null = null
  // Incremented by stop() to invalidate any in-flight start(). start() captures
  // the value at entry and re-checks it after every await.
  private generation = 0
  private readonly callbacks: CameraCallbacks

  constructor(callbacks: CameraCallbacks = {}) {
    this.callbacks = callbacks
  }

  getState(): CameraState {
    return this.state
  }

  // Override the sampling canvas size (e.g. to match the engine grid). Cleared
  // by passing nothing; the manager then derives a size from the video.
  setTarget(width?: number, height?: number): void {
    this.target = width && height ? { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) } : null
    if (this.canvas && this.target) {
      this.canvas.width = this.target.width
      this.canvas.height = this.target.height
    }
  }

  async start(): Promise<void> {
    if (this.state === 'active' || this.state === 'requesting') return
    if (!isCameraSupported()) {
      this.setState('unavailable')
      return
    }

    const generation = this.generation
    this.setState('requesting')

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640 } })
    } catch (error) {
      // Stopped while the permission prompt was open: nothing was acquired, so
      // swallow the rejection instead of flipping to denied/unavailable.
      if (shouldAbortStart(generation, this.generation, this.state)) return
      this.handleAcquireError(error)
      return
    }

    // Stopped during the permission prompt (the stream resolved after stop()):
    // release the just-granted stream so the camera indicator turns back off,
    // and never go active or start the sample loop.
    if (shouldAbortStart(generation, this.generation, this.state)) {
      releaseStream(stream)
      return
    }

    this.stream = stream

    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.srcObject = stream
    this.video = video

    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) {
      this.stop()
      this.setState('unavailable')
      this.callbacks.onError?.('Your browser could not open the camera canvas.')
      return
    }
    this.canvas = canvas
    this.context = context

    try {
      await video.play()
    } catch {
      // Autoplay can reject even with a live track; sampling still works.
    }

    // Stopped during video.play(): stop() has already released the stream and
    // cleared the elements, so bail without going active or starting sampling.
    if (shouldAbortStart(generation, this.generation, this.state)) return

    this.setState('active')
    this.rafId = requestAnimationFrame(this.sample)
  }

  stop(): void {
    // Invalidate any in-flight start() first, even before a stream exists, so a
    // permission prompt that resolves after stop() releases its stream instead
    // of leaving the camera live and the indicator on.
    this.generation += 1
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    }
    if (this.stream) {
      releaseStream(this.stream)
      this.stream = null
    }
    if (this.video) {
      this.video.pause()
      this.video.srcObject = null
      this.video = null
    }
    this.canvas = null
    this.context = null
    if (this.state !== 'denied' && this.state !== 'unavailable') this.setState('idle')
  }

  private sample = (): void => {
    const video = this.video
    const canvas = this.canvas
    const context = this.context
    if (!video || !canvas || !context) return

    if (video.readyState >= 2 && video.videoWidth > 0) {
      const size = this.target ?? cameraSampleSize(video.videoWidth, video.videoHeight)
      if (canvas.width !== size.width || canvas.height !== size.height) {
        canvas.width = size.width
        canvas.height = size.height
      }
      context.save()
      context.translate(size.width, 0)
      context.scale(-1, 1)
      context.drawImage(video, 0, 0, size.width, size.height)
      context.restore()
      this.callbacks.onFrame?.(context.getImageData(0, 0, size.width, size.height))
    }

    this.rafId = requestAnimationFrame(this.sample)
  }

  private handleAcquireError(error: unknown): void {
    if (error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'SecurityError')) {
      this.setState('denied')
      this.callbacks.onError?.('Camera access was blocked. Allow it in your browser to use the live source.')
      return
    }
    this.setState('unavailable')
    const message = error instanceof Error ? error.message : 'No camera is available.'
    this.callbacks.onError?.(message)
  }

  private setState(state: CameraState): void {
    if (this.state === state) return
    this.state = state
    this.callbacks.onStateChange?.(state)
  }
}
