import { describe, expect, it } from 'vitest'
import { bannerDimensions } from './banner'
import { cameraSampleSize, LIVE_COLUMN_CAP, shouldAbortStart } from './camera'
import { cappedFrameCount, decodeAnimatedImage, frameDurationMs, MAX_ANIMATION_BYTES, MAX_ANIMATION_FRAMES } from './animated'
import {
  clampFps,
  extractVideoFrames,
  isAtTime,
  needsDurationProbe,
  plannedFrameCount,
  DEFAULT_VIDEO_FPS,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_FPS,
} from './video'

describe('bannerDimensions', () => {
  it('sizes to the widest line plus symmetric padding', () => {
    const dims = bannerDimensions([100, 260, 40], 120)
    const padding = Math.round(120 * 0.4)
    const lineHeight = Math.round(120 * 1.2)
    expect(dims.padding).toBe(padding)
    expect(dims.lineHeight).toBe(lineHeight)
    expect(dims.width).toBe(Math.ceil(260 + padding * 2))
    expect(dims.height).toBe(Math.ceil(lineHeight * 3 + padding * 2))
  })

  it('never collapses to zero for empty input', () => {
    const dims = bannerDimensions([], 120)
    expect(dims.width).toBeGreaterThan(0)
    expect(dims.height).toBeGreaterThan(0)
  })
})

describe('cameraSampleSize', () => {
  it('preserves aspect and caps width', () => {
    expect(cameraSampleSize(1280, 720, 480)).toEqual({ width: 480, height: 270 })
  })

  it('does not upscale a small source', () => {
    expect(cameraSampleSize(320, 240, 480)).toEqual({ width: 320, height: 240 })
  })

  it('falls back to a default frame for a degenerate source', () => {
    expect(cameraSampleSize(0, 0, 480)).toEqual({ width: 480, height: 360 })
  })

  it('exposes a live column cap', () => {
    expect(LIVE_COLUMN_CAP).toBe(100)
  })
})

describe('frameDurationMs', () => {
  it('converts microseconds to milliseconds', () => {
    expect(frameDurationMs(100_000)).toBe(100)
    expect(frameDurationMs(41_667)).toBe(42)
  })

  it('falls back to 100ms for null or non-positive input', () => {
    expect(frameDurationMs(null)).toBe(100)
    expect(frameDurationMs(0)).toBe(100)
    expect(frameDurationMs(-5)).toBe(100)
  })

  it('never returns below 1ms for a tiny positive duration', () => {
    expect(frameDurationMs(200)).toBe(1)
  })
})

describe('cappedFrameCount', () => {
  it('caps at the animation frame limit', () => {
    expect(cappedFrameCount(1000)).toBe(MAX_ANIMATION_FRAMES)
  })

  it('floors and guards degenerate counts', () => {
    expect(cappedFrameCount(12.9)).toBe(12)
    expect(cappedFrameCount(0)).toBe(1)
    expect(cappedFrameCount(Number.POSITIVE_INFINITY)).toBe(1)
  })
})

describe('clampFps', () => {
  it('keeps values inside 1..max', () => {
    expect(clampFps(DEFAULT_VIDEO_FPS)).toBe(8)
    expect(clampFps(99)).toBe(MAX_VIDEO_FPS)
    expect(clampFps(0)).toBe(1)
    expect(clampFps(Number.NaN)).toBe(1)
  })

  it('rounds fractional fps', () => {
    expect(clampFps(7.6)).toBe(8)
  })
})

describe('plannedFrameCount', () => {
  it('multiplies duration by fps and floors', () => {
    expect(plannedFrameCount(5, 8)).toBe(40)
    expect(plannedFrameCount(2.5, 8)).toBe(20)
  })

  it('caps at the frame limit', () => {
    expect(plannedFrameCount(600, 15, 240)).toBe(240)
  })

  it('returns at least one frame for a valid clip', () => {
    expect(plannedFrameCount(0.05, 8)).toBe(1)
    expect(plannedFrameCount(0, 8)).toBe(1)
  })

  it('collapses a non-finite duration to a single frame', () => {
    expect(plannedFrameCount(Number.POSITIVE_INFINITY, 8)).toBe(1)
    expect(plannedFrameCount(Number.NaN, 8)).toBe(1)
  })
})

describe('isAtTime', () => {
  it('treats positions within the epsilon as already there', () => {
    expect(isAtTime(0, 0)).toBe(true)
    expect(isAtTime(0, 0.005)).toBe(true)
    expect(isAtTime(2.5, 2.5)).toBe(true)
  })

  it('treats a meaningful gap as a real seek', () => {
    expect(isAtTime(0, 0.5)).toBe(false)
    expect(isAtTime(0, 0.01)).toBe(false)
  })
})

describe('needsDurationProbe', () => {
  it('flags non-finite or non-positive durations', () => {
    expect(needsDurationProbe(Number.POSITIVE_INFINITY)).toBe(true)
    expect(needsDurationProbe(Number.NaN)).toBe(true)
    expect(needsDurationProbe(0)).toBe(true)
    expect(needsDurationProbe(-1)).toBe(true)
  })

  it('accepts a finite positive duration', () => {
    expect(needsDurationProbe(5)).toBe(false)
    expect(needsDurationProbe(0.1)).toBe(false)
  })
})

describe('shouldAbortStart', () => {
  it('aborts when the generation token was invalidated', () => {
    expect(shouldAbortStart(1, 2, 'requesting')).toBe(true)
  })

  it('aborts when the manager left the requesting state', () => {
    expect(shouldAbortStart(1, 1, 'idle')).toBe(true)
    expect(shouldAbortStart(1, 1, 'active')).toBe(true)
  })

  it('continues while the token is current and still requesting', () => {
    expect(shouldAbortStart(1, 1, 'requesting')).toBe(false)
  })
})

describe('source byte caps', () => {
  it('rejects an oversized video before any decode work', async () => {
    const oversized = { size: MAX_VIDEO_BYTES + 1, type: 'video/mp4' } as unknown as File
    await expect(extractVideoFrames(oversized)).rejects.toThrow('over 80 MB')
  })

  it('rejects an oversized animation before buffering it', async () => {
    const oversized = { size: MAX_ANIMATION_BYTES + 1, type: 'image/gif' } as unknown as File
    await expect(decodeAnimatedImage(oversized)).rejects.toThrow('over 20 MB')
  })
})
