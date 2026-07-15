// Glyph movie exporters: a self-playing POSIX terminal script, an asciinema
// v2 .cast recording, and a single-file HTML player. All three are pure string
// builders that take pre-rendered frames plus per-frame durations, so the whole
// module is DOM-free and unit-testable under Node. The UI feeds ANSI frames
// (via the artworkToAnsi profile pipeline) to the script/cast builders and
// pre-rendered HTML frames to the HTML player.

// Frame and column caps. The UI enforces these before offering a download; the
// builders also throw so a hostile or oversized call can never slip through.
export const MOVIE_FRAME_CAP = 240
export const MOVIE_COLUMN_CAP = 140

// Real ESC byte, used where the payload must carry actual terminal control
// bytes (asciicast event data). The shell script instead emits printf octal
// escapes (\033...) so its machinery stays ASCII-clean.
const ESC = '\u001b'
const CAST_CLEAR_HOME = `${ESC}[2J${ESC}[H`

function assertFrames(frames: readonly unknown[], durationsMs: readonly number[]) {
  if (frames.length === 0) throw new Error('A movie needs at least one frame.')
  if (frames.length !== durationsMs.length) {
    throw new Error(`Frame/duration length mismatch: ${frames.length} frames vs ${durationsMs.length} durations.`)
  }
  if (frames.length > MOVIE_FRAME_CAP) {
    throw new Error(`Too many frames: ${frames.length} exceeds the cap of ${MOVIE_FRAME_CAP}.`)
  }
}

function assertColumns(columns: number) {
  if (columns > MOVIE_COLUMN_CAP) {
    throw new Error(`Too many columns: ${columns} exceeds the cap of ${MOVIE_COLUMN_CAP}.`)
  }
}

// --- Terminal movie script -------------------------------------------------

// Wrap arbitrary bytes for embedding inside a POSIX single-quoted string. Only
// the single quote is special inside '...'; every other byte (backslash, $,
// ESC, newline, backtick) is already literal. Each ' becomes '\'' which closes
// the quote, contributes an escaped literal quote, then reopens the quote. This
// makes it impossible for hostile frame content to break out of the quoting.
function shSingleQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`
}

// A comment line cannot contain a newline (it would end the comment and let the
// remainder execute) or other control bytes. Collapse them to spaces.
function sanitizeCommentLine(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim()
}

// Milliseconds to a shell sleep operand in seconds, trimmed of trailing zeros.
function sleepSeconds(ms: number): string {
  const seconds = Math.max(0, ms) / 1000
  if (seconds === 0) return '0'
  return seconds.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
}

export function buildTerminalMovieScript(
  frames: string[],
  durationsMs: number[],
  opts: { loop: boolean; title?: string },
): string {
  assertFrames(frames, durationsMs)

  const title = sanitizeCommentLine(opts.title ?? 'GlyphLab movie')
  const header = [
    '#!/bin/sh',
    `# ${title}`,
    '# Self-contained terminal movie built with GlyphLab. Frames are embedded',
    '# ANSI; playback restores your terminal on exit. Run: sh glyphlab-movie.sh',
    '# (Ctrl-C to stop). Set GLYPHLAB_FAST=1 to skip all frame delays.',
  ].join('\n')

  // Machinery escapes are written as printf octal so the file body stays ASCII.
  const setup = [
    'cleanup() {',
    "  printf '\\033[?25h\\033[?1049l'",
    '}',
    'trap cleanup EXIT INT TERM',
    "printf '\\033[?1049h\\033[?25l'",
  ].join('\n')

  const frameBlocks = frames.map((frame, index) => {
    const lines = [
      "printf '\\033[2J\\033[H'",
      `printf '%s' ${shSingleQuote(frame)}`,
      `if [ -z "$GLYPHLAB_FAST" ]; then sleep ${sleepSeconds(durationsMs[index])}; fi`,
    ]
    return lines.join('\n')
  })

  let playback: string
  if (opts.loop) {
    const indented = frameBlocks
      .join('\n')
      .split('\n')
      .map((line) => (line.length ? `  ${line}` : line))
      .join('\n')
    playback = `while true; do\n${indented}\ndone`
  } else {
    playback = frameBlocks.join('\n')
  }

  return `${header}\n\n${setup}\n\n${playback}\n`
}

// --- asciinema cast v2 -----------------------------------------------------

function roundTime(seconds: number): number {
  return Math.round(seconds * 1000) / 1000
}

// asciicast raw output is read in terminal raw mode, so every row break must be
// a full CRLF, not a bare LF (which would only move the cursor down a line).
function toCrlf(frame: string): string {
  return frame.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n')
}

export function buildCastFile(
  frames: string[],
  durationsMs: number[],
  opts: { width: number; height: number; title?: string },
): string {
  assertFrames(frames, durationsMs)
  assertColumns(opts.width)

  const header: Record<string, unknown> = { version: 2, width: opts.width, height: opts.height }
  if (opts.title) header.title = opts.title

  const lines = [JSON.stringify(header)]
  // Event i appears at the cumulative sum of prior durations. Times are forced
  // strictly increasing (min 1ms apart) so a zero-duration frame cannot produce
  // a duplicate timestamp, which some players reject.
  let cursor = 0
  let previous = -1
  for (let index = 0; index < frames.length; index += 1) {
    let time = roundTime(cursor)
    if (time <= previous) time = roundTime(previous + 0.001)
    previous = time
    const data = CAST_CLEAR_HOME + toCrlf(frames[index])
    lines.push(JSON.stringify([time, 'o', data]))
    cursor = time + Math.max(0, durationsMs[index]) / 1000
  }
  return `${lines.join('\n')}\n`
}

// --- HTML movie player -----------------------------------------------------

function utf8Bytes(value: string): number {
  return new TextEncoder().encode(value).length
}

// Serialize the frame payload for safe embedding inside a <script> block. JSON
// handles quotes/backslashes; the post-pass neutralizes the two sequences that
// can still terminate a script element (</ and <!--) so no frame content can
// break out of the script context.
function embedJson(value: unknown): string {
  return JSON.stringify(value).replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--')
}

// Rough static size of the player shell (everything but the frame payload).
// Used by estimateHtmlPlayerBytes so the UI can preview the download size.
const HTML_PLAYER_STATIC_BYTES = 3600

export function estimateHtmlPlayerBytes(frames: Array<{ html: string }>): number {
  const payload = embedJson(frames.map((frame) => frame.html))
  return HTML_PLAYER_STATIC_BYTES + utf8Bytes(payload)
}

function escapeHtmlText(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function sanitizeCssColor(color: string): string {
  if (/^#[0-9a-fA-F]{3}$/.test(color) || /^#[0-9a-fA-F]{6}$/.test(color)) return color
  if (/^rgba?\(\s*[\d.]+[\s,]+[\d.]+[\s,]+[\d.]+(?:[\s,/]+[\d.]+)?\s*\)$/.test(color)) return color
  return '#0c0d0d'
}

export function buildHtmlMoviePlayer(
  frames: Array<{ html: string }>,
  durationsMs: number[],
  opts: { columns: number; rows: number; background: string; title: string },
): string {
  assertFrames(frames, durationsMs)
  assertColumns(opts.columns)

  const title = escapeHtmlText(sanitizeCommentLine(opts.title) || 'GlyphLab movie')
  const background = sanitizeCssColor(opts.background)
  const framePayload = embedJson(frames.map((frame) => frame.html))
  const durationPayload = embedJson(durationsMs.map((ms) => Math.max(0, ms)))

  const script = `(function () {
  var frames = ${framePayload};
  var durations = ${durationPayload};
  var stage = document.getElementById('stage');
  var scrub = document.getElementById('scrub');
  var counter = document.getElementById('counter');
  var toggle = document.getElementById('toggle');
  var loopBox = document.getElementById('loop');
  var current = 0;
  var playing = true;
  var timer = null;
  scrub.max = String(frames.length - 1);
  function render() {
    stage.innerHTML = frames[current];
    scrub.value = String(current);
    counter.textContent = (current + 1) + ' / ' + frames.length;
  }
  function clearTimer() {
    if (timer !== null) { clearTimeout(timer); timer = null; }
  }
  function schedule() {
    clearTimer();
    if (!playing) return;
    timer = setTimeout(function () {
      if (current + 1 >= frames.length) {
        if (loopBox.checked) { current = 0; } else { setPlaying(false); return; }
      } else {
        current += 1;
      }
      render();
      schedule();
    }, Math.max(16, durations[current]));
  }
  function setPlaying(state) {
    playing = state;
    toggle.textContent = playing ? 'Pause' : 'Play';
    toggle.setAttribute('aria-pressed', playing ? 'true' : 'false');
    if (playing) { if (current >= frames.length - 1 && !loopBox.checked) current = 0; render(); schedule(); }
    else clearTimer();
  }
  function step(delta) {
    setPlaying(false);
    current = Math.min(frames.length - 1, Math.max(0, current + delta));
    render();
  }
  toggle.addEventListener('click', function () { setPlaying(!playing); });
  scrub.addEventListener('input', function () {
    setPlaying(false);
    current = Math.min(frames.length - 1, Math.max(0, parseInt(scrub.value, 10) || 0));
    render();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === ' ' || event.code === 'Space') { event.preventDefault(); setPlaying(!playing); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
  });
  render();
  schedule();
})();`

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  :root { color-scheme: dark; }
  html, body { margin: 0; background: #0c0d0d; color: #e4e4e7; }
  body { font-family: Manrope, ui-sans-serif, system-ui, sans-serif; }
  .wrap { display: flex; flex-direction: column; min-height: 100vh; }
  .screen { flex: 1; display: flex; justify-content: center; align-items: center; padding: 16px; overflow: auto; }
  pre#stage {
    margin: 0;
    background: ${background};
    padding: 12px;
    font: 13px/1.12 "IBM Plex Mono", ui-monospace, SFMono-Regular, Consolas, monospace;
    white-space: pre;
  }
  .controls { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-top: 1px solid #27272a; background: #0c0d0d; }
  .controls button {
    font: 600 13px Manrope, sans-serif; color: #0c0d0d; background: #fbbf24;
    border: 0; padding: 6px 14px; cursor: pointer;
  }
  .controls button:focus-visible { outline: 2px solid #fbbf24; outline-offset: 2px; }
  .controls label { font-size: 13px; color: #a1a1aa; display: inline-flex; align-items: center; gap: 6px; }
  .controls input[type=range] { flex: 1; accent-color: #fbbf24; }
  .controls input:focus-visible { outline: 2px solid #fbbf24; outline-offset: 2px; }
  #counter { font: 13px "IBM Plex Mono", monospace; color: #a1a1aa; min-width: 72px; text-align: right; }
</style>
</head>
<body>
<div class="wrap">
  <div class="screen"><pre id="stage" role="img" aria-label="${title}"></pre></div>
  <div class="controls">
    <button id="toggle" type="button" aria-pressed="true">Pause</button>
    <input id="scrub" type="range" min="0" step="1" value="0" aria-label="Scrub frames">
    <label><input id="loop" type="checkbox" checked> Loop</label>
    <span id="counter">1 / ${frames.length}</span>
  </div>
</div>
<script>
${script}
</script>
</body>
</html>
`
}
