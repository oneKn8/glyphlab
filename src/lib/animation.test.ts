import { describe, expect, it } from 'vitest'
import {
  clampFrameIndex,
  fitWithin,
  frameIndexAt,
  frameStartTime,
  stepFrame,
  totalDuration,
} from './animation'

describe('totalDuration', () => {
  it('sums positive durations', () => {
    expect(totalDuration([100, 50, 25])).toBe(175)
  })

  it('treats negative entries as zero', () => {
    expect(totalDuration([100, -40, 20])).toBe(120)
  })

  it('is zero for an empty timeline', () => {
    expect(totalDuration([])).toBe(0)
  })
})

describe('frameIndexAt', () => {
  it('returns -1 for zero frames', () => {
    expect(frameIndexAt(0, [], true)).toBe(-1)
    expect(frameIndexAt(500, [], false)).toBe(-1)
  })

  it('always returns 0 for a single frame', () => {
    expect(frameIndexAt(0, [100], false)).toBe(0)
    expect(frameIndexAt(99999, [100], true)).toBe(0)
    expect(frameIndexAt(-50, [100], false)).toBe(0)
  })

  it('clamps negative elapsed to the first frame', () => {
    expect(frameIndexAt(-1000, [100, 100, 100], false)).toBe(0)
  })

  it('walks regular durations', () => {
    const durations = [100, 100, 100]
    expect(frameIndexAt(0, durations, false)).toBe(0)
    expect(frameIndexAt(99, durations, false)).toBe(0)
    expect(frameIndexAt(100, durations, false)).toBe(1)
    expect(frameIndexAt(250, durations, false)).toBe(2)
  })

  it('handles irregular durations', () => {
    const durations = [50, 300, 20]
    expect(frameIndexAt(40, durations, false)).toBe(0)
    expect(frameIndexAt(50, durations, false)).toBe(1)
    expect(frameIndexAt(349, durations, false)).toBe(1)
    expect(frameIndexAt(350, durations, false)).toBe(2)
  })

  it('holds on the last frame past the end when not looping', () => {
    expect(frameIndexAt(10_000, [100, 100, 100], false)).toBe(2)
  })

  it('wraps within the total duration when looping', () => {
    const durations = [100, 100, 100]
    expect(frameIndexAt(300, durations, true)).toBe(0)
    expect(frameIndexAt(350, durations, true)).toBe(0)
    expect(frameIndexAt(450, durations, true)).toBe(1)
    expect(frameIndexAt(550, durations, true)).toBe(2)
    expect(frameIndexAt(650, durations, true)).toBe(0)
  })

  it('skips zero-duration frames in the middle', () => {
    const durations = [100, 0, 100]
    expect(frameIndexAt(100, durations, false)).toBe(2)
  })

  it('defines behaviour when every frame is zero-length', () => {
    expect(frameIndexAt(0, [0, 0, 0], true)).toBe(0)
    expect(frameIndexAt(500, [0, 0, 0], false)).toBe(2)
  })
})

describe('frameStartTime', () => {
  it('returns the cumulative time before a frame', () => {
    const durations = [100, 200, 50]
    expect(frameStartTime(0, durations)).toBe(0)
    expect(frameStartTime(1, durations)).toBe(100)
    expect(frameStartTime(2, durations)).toBe(300)
  })

  it('clamps an out-of-range index to the full duration', () => {
    expect(frameStartTime(99, [100, 100])).toBe(200)
    expect(frameStartTime(-5, [100, 100])).toBe(0)
  })
})

describe('clampFrameIndex', () => {
  it('clamps into range', () => {
    expect(clampFrameIndex(-3, 5)).toBe(0)
    expect(clampFrameIndex(9, 5)).toBe(4)
    expect(clampFrameIndex(2, 5)).toBe(2)
  })

  it('returns -1 for an empty set', () => {
    expect(clampFrameIndex(0, 0)).toBe(-1)
  })
})

describe('stepFrame', () => {
  it('clamps at the ends when not looping', () => {
    expect(stepFrame(0, -1, 3, false)).toBe(0)
    expect(stepFrame(2, 1, 3, false)).toBe(2)
    expect(stepFrame(1, 1, 3, false)).toBe(2)
  })

  it('wraps in both directions when looping', () => {
    expect(stepFrame(2, 1, 3, true)).toBe(0)
    expect(stepFrame(0, -1, 3, true)).toBe(2)
  })

  it('returns -1 for an empty set', () => {
    expect(stepFrame(0, 1, 0, true)).toBe(-1)
  })
})

describe('fitWithin', () => {
  it('leaves small sizes untouched', () => {
    expect(fitWithin(800, 600, 1400)).toEqual({ width: 800, height: 600 })
  })

  it('scales the longer edge down to the cap', () => {
    expect(fitWithin(2800, 1400, 1400)).toEqual({ width: 1400, height: 700 })
  })

  it('never returns below 1x1', () => {
    expect(fitWithin(0, 0, 1400)).toEqual({ width: 1, height: 1 })
  })
})
