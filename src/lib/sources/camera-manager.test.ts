import { afterEach, describe, expect, it, vi } from 'vitest'
import { CameraManager, type CameraState } from './camera'

// The engine runs vitest in the node environment (no jsdom), so the CameraManager
// is exercised against hand-built fakes for navigator/document/rAF. This covers
// the cancellation race that pure helpers cannot: stop() during an in-flight
// start() must release every acquired track and never go active.

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

let trackStop: ReturnType<typeof vi.fn>
let rafSpy: ReturnType<typeof vi.fn>
let cancelSpy: ReturnType<typeof vi.fn>
let fakeVideo: Record<string, unknown>
let fakeCanvas: Record<string, unknown>

function makeStream(): MediaStream {
  return { getTracks: () => [{ stop: trackStop }] } as unknown as MediaStream
}

function installGlobals(getUserMedia: () => Promise<MediaStream>): void {
  trackStop = vi.fn()
  rafSpy = vi.fn(() => 7)
  cancelSpy = vi.fn()
  fakeVideo = {
    muted: false,
    playsInline: false,
    srcObject: null,
    play: vi.fn(() => Promise.resolve()),
    pause: vi.fn(),
  }
  fakeCanvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ({}) as unknown as CanvasRenderingContext2D),
  }
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
  vi.stubGlobal('document', {
    createElement: (tag: string) => (tag === 'video' ? fakeVideo : fakeCanvas),
  })
  vi.stubGlobal('requestAnimationFrame', rafSpy)
  vi.stubGlobal('cancelAnimationFrame', cancelSpy)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CameraManager cancellation race', () => {
  it('releases a stream that resolves after stop() and never goes active', async () => {
    // getUserMedia stays pending until we resolve it by hand.
    let grant: (stream: MediaStream) => void = () => {}
    installGlobals(() => new Promise<MediaStream>((resolve) => { grant = resolve }))

    const states: CameraState[] = []
    const manager = new CameraManager({ onStateChange: (s) => states.push(s) })

    const started = manager.start()
    expect(manager.getState()).toBe('requesting')

    // User closes the source before the permission prompt resolves.
    manager.stop()
    expect(manager.getState()).toBe('idle')

    // The prompt resolves late: the freshly granted stream must be torn down.
    grant(makeStream())
    await started

    expect(trackStop).toHaveBeenCalledTimes(1)
    expect(manager.getState()).toBe('idle')
    expect(states).not.toContain('active')
    expect(rafSpy).not.toHaveBeenCalled()
    expect(fakeVideo.srcObject).toBeNull()
  })

  it('tears down and stays idle when stopped during video.play()', async () => {
    installGlobals(() => Promise.resolve(makeStream()))
    let finishPlay: () => void = () => {}
    fakeVideo.play = vi.fn(() => new Promise<void>((resolve) => { finishPlay = resolve }))

    const states: CameraState[] = []
    const manager = new CameraManager({ onStateChange: (s) => states.push(s) })

    const started = manager.start()
    await flush() // advance past getUserMedia; parked awaiting video.play()

    manager.stop()
    finishPlay()
    await started

    expect(manager.getState()).toBe('idle')
    expect(states).not.toContain('active')
    expect(rafSpy).not.toHaveBeenCalled()
    // stop() released the stream that start() had already assigned.
    expect(trackStop).toHaveBeenCalledTimes(1)
  })

  it('goes active and schedules sampling on an uninterrupted start', async () => {
    installGlobals(() => Promise.resolve(makeStream()))

    const states: CameraState[] = []
    const manager = new CameraManager({ onStateChange: (s) => states.push(s) })

    await manager.start()

    expect(manager.getState()).toBe('active')
    expect(states).toEqual(['requesting', 'active'])
    expect(rafSpy).toHaveBeenCalledTimes(1)

    manager.stop()
    expect(cancelSpy).toHaveBeenCalledWith(7)
    expect(manager.getState()).toBe('idle')
    expect(trackStop).toHaveBeenCalledTimes(1)
  })
})
