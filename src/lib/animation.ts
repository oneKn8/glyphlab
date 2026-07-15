// Pure motion-runtime helpers. No DOM access; fully unit-tested. The playback
// clock maps elapsed wall-clock time onto a frame index against per-frame
// durations, which lets scrubbing, stepping, and looped playback share one
// source of truth.

export interface GlyphAnimation {
  sourceFrames: ImageData[]
  durations: number[]
}

// Sum of frame durations in milliseconds. Negative entries are treated as zero
// so a malformed decode cannot produce a negative timeline.
export function totalDuration(durations: number[]): number {
  let sum = 0
  for (const duration of durations) sum += Math.max(0, duration)
  return sum
}

// Elapsed time at the first instant frame `index` is shown. Clamped to the
// available range so callers can seek to any frame safely.
export function frameStartTime(index: number, durations: number[]): number {
  const stop = Math.min(Math.max(0, index), durations.length)
  let acc = 0
  for (let i = 0; i < stop; i += 1) acc += Math.max(0, durations[i])
  return acc
}

// Frame index shown at `elapsedMs`. Returns -1 for an empty timeline. Negative
// elapsed clamps to the first frame. When `loop` is false, time past the end
// holds on the last frame; when true it wraps within the total duration.
export function frameIndexAt(elapsedMs: number, durations: number[], loop: boolean): number {
  const count = durations.length
  if (count === 0) return -1
  if (count === 1) return 0

  const total = totalDuration(durations)
  // Every frame is zero-length: there is no timeline to advance along.
  if (total <= 0) return loop ? 0 : count - 1

  let time = elapsedMs
  if (time < 0) time = 0
  if (time >= total) {
    if (!loop) return count - 1
    time %= total
  }

  let acc = 0
  for (let i = 0; i < count; i += 1) {
    acc += Math.max(0, durations[i])
    if (time < acc) return i
  }
  return count - 1
}

// Clamp a frame index into [0, count - 1]; -1 when there are no frames.
export function clampFrameIndex(index: number, count: number): number {
  if (count <= 0) return -1
  if (index < 0) return 0
  if (index >= count) return count - 1
  return index
}

// Advance a frame index by `delta`. Wraps in both directions when looping,
// otherwise clamps to the ends.
export function stepFrame(current: number, delta: number, count: number, loop: boolean): number {
  if (count <= 0) return -1
  const next = current + delta
  if (loop) return ((next % count) + count) % count
  return clampFrameIndex(next, count)
}

// Scale a source size down to fit within `maxSide` on its longer edge,
// preserving aspect ratio. Never upscales; result is at least 1x1. Shared by
// the motion source ingesters so every frame honours the 1400px pipeline cap.
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const longest = Math.max(width, height)
  const scale = longest > maxSide ? maxSide / longest : 1
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}
