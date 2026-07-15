import { describe, expect, it } from 'vitest'
import { createHistory } from './history'

function clock(start = 0) {
  let t = start
  return {
    tick: (ms: number) => { t += ms },
    set: (ms: number) => { t = ms },
    now: () => t,
  }
}

describe('createHistory', () => {
  it('starts with the initial state and no undo/redo', () => {
    const h = createHistory({ n: 0 })
    expect(h.current()).toEqual({ n: 0 })
    expect(h.canUndo()).toBe(false)
    expect(h.canRedo()).toBe(false)
    expect(h.size()).toBe(1)
  })

  it('pushes distinct states and walks undo/redo', () => {
    const c = clock()
    const h = createHistory(0, { now: c.now })
    c.tick(1000); h.push(1)
    c.tick(1000); h.push(2)
    expect(h.current()).toBe(2)
    expect(h.undo()).toBe(1)
    expect(h.undo()).toBe(0)
    expect(h.undo()).toBeNull()
    expect(h.canUndo()).toBe(false)
    expect(h.redo()).toBe(1)
    expect(h.redo()).toBe(2)
    expect(h.redo()).toBeNull()
  })

  it('does not coalesce when no key is supplied', () => {
    const c = clock()
    const h = createHistory(0, { now: c.now })
    h.push(1)
    h.push(2)
    expect(h.size()).toBe(3)
  })

  it('coalesces same-key pushes inside the window into one entry', () => {
    const c = clock()
    const h = createHistory(0, { now: c.now, coalesceWindowMs: 400 })
    c.tick(50); h.push(1, 'columns')
    c.tick(50); h.push(2, 'columns')
    c.tick(50); h.push(3, 'columns')
    expect(h.size()).toBe(2)
    expect(h.current()).toBe(3)
    expect(h.undo()).toBe(0)
  })

  it('coalesces exactly at the window boundary but not beyond it', () => {
    const c = clock()
    const h = createHistory(0, { now: c.now, coalesceWindowMs: 400 })
    c.tick(1); h.push(1, 'k') // baseline entry at t=1
    c.tick(400); h.push(2, 'k') // exactly 400ms later -> coalesce
    expect(h.size()).toBe(2)
    expect(h.current()).toBe(2)
    c.tick(401); h.push(3, 'k') // 401ms later -> new entry
    expect(h.size()).toBe(3)
  })

  it('does not coalesce across different keys', () => {
    const c = clock()
    const h = createHistory(0, { now: c.now })
    c.tick(10); h.push(1, 'a')
    c.tick(10); h.push(2, 'b')
    expect(h.size()).toBe(3)
  })

  it('treats a continuous same-key drip as one entry via the sliding window', () => {
    const c = clock()
    const h = createHistory(0, { now: c.now, coalesceWindowMs: 400 })
    for (let i = 1; i <= 20; i += 1) {
      c.tick(399)
      h.push(i, 'drag')
    }
    expect(h.size()).toBe(2)
    expect(h.current()).toBe(20)
  })

  it('discards the redo tail when a new state is pushed after undo', () => {
    const c = clock()
    const h = createHistory(0, { now: c.now })
    c.tick(1000); h.push(1)
    c.tick(1000); h.push(2)
    h.undo()
    expect(h.canRedo()).toBe(true)
    c.tick(1000); h.push(9)
    expect(h.canRedo()).toBe(false)
    expect(h.current()).toBe(9)
    expect(h.undo()).toBe(1)
  })

  it('evicts oldest entries beyond capacity', () => {
    const c = clock()
    const h = createHistory(0, { now: c.now, capacity: 5 })
    for (let i = 1; i <= 10; i += 1) {
      c.tick(1000)
      h.push(i)
    }
    expect(h.size()).toBe(5)
    expect(h.current()).toBe(10)
    // Walk all the way back: oldest reachable state is 6 (0..5 evicted).
    let last: number | null = 10
    let value: number | null
    while ((value = h.undo()) !== null) last = value
    expect(last).toBe(6)
    expect(h.size()).toBe(5)
  })

  it('keeps the current pointer valid after eviction', () => {
    const c = clock()
    const h = createHistory('init', { now: c.now, capacity: 3 })
    for (let i = 0; i < 5; i += 1) {
      c.tick(1000)
      h.push(`s${i}`)
    }
    expect(h.current()).toBe('s4')
    expect(h.canUndo()).toBe(true)
    expect(h.undo()).toBe('s3')
    expect(h.undo()).toBe('s2')
    expect(h.undo()).toBeNull()
  })
})
