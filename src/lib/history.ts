// Generic undo/redo store with time-windowed coalescing. Pure: no DOM, no
// globals. The clock is injectable so tests can drive coalescing boundaries
// deterministically. Rapid consecutive pushes carrying the same coalesce key
// within the window collapse into a single entry (one slider drag = one undo
// step); a null key never coalesces.

export interface HistoryOptions {
  capacity?: number
  coalesceWindowMs?: number
  now?: () => number
}

export interface HistoryEntry<T> {
  state: T
  key: string | null
  time: number
}

export interface History<T> {
  push(state: T, coalesceKey?: string | null): void
  undo(): T | null
  redo(): T | null
  canUndo(): boolean
  canRedo(): boolean
  current(): T
  size(): number
}

const DEFAULT_CAPACITY = 100
const DEFAULT_WINDOW_MS = 400

export function createHistory<T>(initial: T, options: HistoryOptions = {}): History<T> {
  const capacity = Math.max(1, Math.floor(options.capacity ?? DEFAULT_CAPACITY))
  const windowMs = Math.max(0, options.coalesceWindowMs ?? DEFAULT_WINDOW_MS)
  const now = options.now ?? (() => Date.now())

  let entries: HistoryEntry<T>[] = [{ state: initial, key: null, time: now() }]
  let index = 0

  function push(state: T, coalesceKey: string | null = null): void {
    // Any redo tail is discarded once a new state is committed.
    if (index < entries.length - 1) entries = entries.slice(0, index + 1)

    const time = now()
    const last = entries[index]
    const canCoalesce =
      coalesceKey != null &&
      last.key === coalesceKey &&
      index === entries.length - 1 &&
      time - last.time <= windowMs

    if (canCoalesce) {
      // Replace the tail in place and advance its timestamp so a continuous
      // drip of same-key changes keeps merging (sliding window between events).
      entries[index] = { state, key: coalesceKey, time }
      return
    }

    entries.push({ state, key: coalesceKey, time })
    index = entries.length - 1

    if (entries.length > capacity) {
      const overflow = entries.length - capacity
      entries = entries.slice(overflow)
      index -= overflow
    }
  }

  function undo(): T | null {
    if (index === 0) return null
    index -= 1
    return entries[index].state
  }

  function redo(): T | null {
    if (index >= entries.length - 1) return null
    index += 1
    return entries[index].state
  }

  return {
    push,
    undo,
    redo,
    canUndo: () => index > 0,
    canRedo: () => index < entries.length - 1,
    current: () => entries[index].state,
    size: () => entries.length,
  }
}
