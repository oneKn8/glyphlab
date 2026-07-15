import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  MOVIE_COLUMN_CAP,
  MOVIE_FRAME_CAP,
  buildCastFile,
  buildHtmlMoviePlayer,
  buildTerminalMovieScript,
  estimateHtmlPlayerBytes,
} from './exporters-movie'

const ESC = '\u001b'
// A colored ANSI frame as the engine's artworkToAnsi would emit it.
const ansiFrame = (marker: string) => `${ESC}[38;2;255;0;0m${marker}${ESC}[0m`

describe('buildTerminalMovieScript', () => {
  const frames = [ansiFrame('FRAME_ONE'), ansiFrame('FRAME_TWO')]
  const durations = [41, 83]

  it('emits a POSIX shebang and origin header without AI attribution', () => {
    const script = buildTerminalMovieScript(frames, durations, { loop: false, title: 'My Movie' })
    expect(script.startsWith('#!/bin/sh\n')).toBe(true)
    expect(script).toContain('# My Movie')
    expect(script).toContain('GlyphLab')
    expect(script.toLowerCase()).not.toContain('claude')
    expect(script.toLowerCase()).not.toContain('anthropic')
  })

  it('includes the verified alt-screen, cursor, and clear escapes as printf octal', () => {
    const script = buildTerminalMovieScript(frames, durations, { loop: false })
    expect(script).toContain('\\033[?1049h') // enter alt screen
    expect(script).toContain('\\033[?1049l') // leave alt screen (cleanup)
    expect(script).toContain('\\033[?25l') // hide cursor
    expect(script).toContain('\\033[?25h') // show cursor (cleanup)
    expect(script).toContain('\\033[2J\\033[H') // clear + home per frame
  })

  it('installs a trap restoring the terminal on EXIT INT TERM', () => {
    const script = buildTerminalMovieScript(frames, durations, { loop: false })
    expect(script).toContain('trap cleanup EXIT INT TERM')
    expect(script).toMatch(/cleanup\(\) \{/)
  })

  it('gates sleeps behind GLYPHLAB_FAST and uses fractional seconds from durations', () => {
    const script = buildTerminalMovieScript(frames, durations, { loop: false })
    expect(script).toContain('if [ -z "$GLYPHLAB_FAST" ]; then sleep 0.041; fi')
    expect(script).toContain('if [ -z "$GLYPHLAB_FAST" ]; then sleep 0.083; fi')
  })

  it('emits one clear+print block per frame', () => {
    const script = buildTerminalMovieScript(frames, durations, { loop: false })
    const printCount = (script.match(/printf '%s'/g) ?? []).length
    expect(printCount).toBe(frames.length)
  })

  it('wraps playback in while true only when looping', () => {
    const looped = buildTerminalMovieScript(frames, durations, { loop: true })
    const once = buildTerminalMovieScript(frames, durations, { loop: false })
    expect(looped).toContain('while true; do')
    expect(looped).toContain('\ndone\n')
    expect(once).not.toContain('while true; do')
  })

  it('quotes hostile frame content so single quotes cannot break out', () => {
    const hostile = `a'b\\c$d\`e'; rm -rf /`
    const script = buildTerminalMovieScript([hostile], [10], { loop: false })
    // The safe single-quote encoding of the hostile frame.
    const expected = `'${hostile.replaceAll("'", "'\\''")}'`
    expect(script).toContain(`printf '%s' ${expected}`)
    // No bare (unescaped) injection: the raw "; rm -rf /" only ever appears
    // inside the quoted literal, never as a live command.
    const liveInjection = script.replaceAll(expected, '')
    expect(liveInjection).not.toContain('rm -rf /')
  })

  it('sanitizes newlines out of the title so it cannot escape the comment', () => {
    const script = buildTerminalMovieScript(frames, durations, { loop: false, title: 'evil\nrm -rf /' })
    const headerLines = script.split('\n').slice(0, 6)
    expect(headerLines.some((line) => line === 'rm -rf /')).toBe(false)
    expect(script).toContain('# evil rm -rf /')
  })

  it('throws on empty frames, length mismatch, and above the frame cap', () => {
    expect(() => buildTerminalMovieScript([], [], { loop: false })).toThrow(/at least one frame/)
    expect(() => buildTerminalMovieScript(['a'], [1, 2], { loop: false })).toThrow(/mismatch/)
    const many = Array.from({ length: MOVIE_FRAME_CAP + 1 }, () => 'x')
    expect(() => buildTerminalMovieScript(many, many.map(() => 1), { loop: false })).toThrow(/cap/)
  })

  it('executes under sh with GLYPHLAB_FAST=1, exits 0, and prints every frame', () => {
    const markers = ['ALPHA_MARK', 'BETA_MARK', "GAMMA'MARK", 'DELTA$MARK']
    const movieFrames = markers.map((m) => ansiFrame(m))
    const script = buildTerminalMovieScript(movieFrames, movieFrames.map(() => 20), { loop: false })
    const dir = mkdtempSync(join(tmpdir(), 'glyphlab-movie-'))
    const file = join(dir, 'movie.sh')
    try {
      writeFileSync(file, script)
      const stdout = execFileSync('sh', [file], {
        env: { ...process.env, GLYPHLAB_FAST: '1' },
        encoding: 'utf-8',
        timeout: 10000,
      })
      for (const marker of markers) {
        expect(stdout).toContain(marker)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('buildCastFile', () => {
  const frames = [ansiFrame('one'), ansiFrame('two'), ansiFrame('three')]
  const durations = [40, 60, 50]

  it('produces JSONL with an exact v2 header and one event per frame', () => {
    const cast = buildCastFile(frames, durations, { width: 80, height: 24, title: 'Cast' })
    const lines = cast.trimEnd().split('\n')
    const header = JSON.parse(lines[0])
    expect(header).toEqual({ version: 2, width: 80, height: 24, title: 'Cast' })
    expect(lines.length).toBe(frames.length + 1)
  })

  it('omits the title field when not provided', () => {
    const cast = buildCastFile(frames, durations, { width: 80, height: 24 })
    const header = JSON.parse(cast.split('\n')[0])
    expect(header).toEqual({ version: 2, width: 80, height: 24 })
  })

  it('emits [number, "o", string] events with strictly increasing times and CRLF discipline', () => {
    const cast = buildCastFile(frames, durations, { width: 80, height: 24 })
    const events = cast.trimEnd().split('\n').slice(1).map((line) => JSON.parse(line))
    let previous = -Infinity
    for (const event of events) {
      expect(Array.isArray(event)).toBe(true)
      expect(event).toHaveLength(3)
      expect(typeof event[0]).toBe('number')
      expect(event[1]).toBe('o')
      expect(typeof event[2]).toBe('string')
      expect(event[0]).toBeGreaterThan(previous)
      previous = event[0]
      // Full-screen redraw prefix per the verified spec.
      expect(event[2].startsWith(`${ESC}[2J${ESC}[H`)).toBe(true)
    }
  })

  it('forces strictly increasing times even with a zero-duration frame', () => {
    const cast = buildCastFile(['a', 'b', 'c'], [0, 0, 0], { width: 10, height: 3 })
    const times = cast.trimEnd().split('\n').slice(1).map((line) => JSON.parse(line)[0])
    for (let i = 1; i < times.length; i += 1) {
      expect(times[i]).toBeGreaterThan(times[i - 1])
    }
  })

  it('converts bare line feeds in frames to CRLF', () => {
    const cast = buildCastFile(['row1\nrow2'], [30], { width: 10, height: 2 })
    const event = JSON.parse(cast.trimEnd().split('\n')[1])
    expect(event[2]).toContain('row1\r\nrow2')
  })

  it('enforces the column cap on width', () => {
    expect(() => buildCastFile(frames, durations, { width: MOVIE_COLUMN_CAP + 1, height: 24 })).toThrow(/cap/)
  })
})

describe('buildHtmlMoviePlayer', () => {
  const frames = [{ html: '<span style="color:#ff0000">A</span>' }, { html: '<span style="color:#00ff00">B</span>' }]
  const durations = [50, 50]
  const opts = { columns: 80, rows: 24, background: '#0c0d0d', title: 'Player' }

  it('is a self-contained HTML document with no external resources', () => {
    const html = buildHtmlMoviePlayer(frames, durations, opts)
    expect(html.startsWith('<!doctype html>')).toBe(true)
    expect(html).not.toMatch(/https?:\/\//)
    expect(html).not.toContain('src=')
  })

  it('embeds every frame and the control markup', () => {
    const html = buildHtmlMoviePlayer(frames, durations, opts)
    expect(html).toContain('color:#ff0000')
    expect(html).toContain('color:#00ff00')
    expect(html).toContain('id="toggle"')
    expect(html).toContain('id="scrub"')
    expect(html).toContain('id="loop"')
    expect(html).toContain('addEventListener(\'keydown\'')
    expect(html).toContain("event.key === 'ArrowRight'")
    expect(html).toContain("event.key === 'ArrowLeft'")
  })

  it('neutralizes script-breakout sequences in frame content', () => {
    const hostile = [{ html: '</script><script>alert(1)</script>' }]
    const html = buildHtmlMoviePlayer(hostile, [10], opts)
    expect(html).not.toContain('</script><script>alert(1)')
    expect(html).toContain('<\\/script>')
  })

  it('estimateHtmlPlayerBytes grows with frame payload size', () => {
    const small = estimateHtmlPlayerBytes([{ html: 'x' }])
    const large = estimateHtmlPlayerBytes([{ html: 'x'.repeat(5000) }])
    expect(large).toBeGreaterThan(small)
    expect(small).toBeGreaterThan(0)
  })

  it('enforces frame and column caps', () => {
    expect(() => buildHtmlMoviePlayer(frames, durations, { ...opts, columns: MOVIE_COLUMN_CAP + 1 })).toThrow(/cap/)
    const many = Array.from({ length: MOVIE_FRAME_CAP + 1 }, () => ({ html: 'x' }))
    expect(() => buildHtmlMoviePlayer(many, many.map(() => 1), opts)).toThrow(/cap/)
  })
})
