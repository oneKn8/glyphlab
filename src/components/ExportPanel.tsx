import { useEffect, useMemo, useRef, useState } from 'react'
import { Boxes, CircleAlert, Clapperboard, Clipboard, Copy, Download, FileCode, Film, Grid3x3, MonitorPlay, Share2, Terminal, ToyBrick } from 'lucide-react'
import {
  artworkToAnsi,
  artworkToHtmlBody,
  copyPng,
  copyRichHtml,
  downloadAnsi,
  downloadBlob,
  downloadHtml,
  downloadPng,
  downloadSvg,
  downloadText,
  toMarkdownFence,
  type AnsiProfile,
} from '../lib/exporters'
import { encodeGif, isWebmRecordingSupported, recordWebm } from '../lib/exporters-motion'
import { buildBrickLinkXml, buildMcFunction, buildPatternChart } from '../lib/exporters-craft'
import {
  buildCastFile,
  buildHtmlMoviePlayer,
  buildTerminalMovieScript,
  estimateHtmlPlayerBytes,
  MOVIE_COLUMN_CAP,
  MOVIE_FRAME_CAP,
} from '../lib/exporters-movie'
import { CRAFT_IDS } from '../lib/glyph-engine'
import { useStore } from '../state/store'
import { SectionTitle } from './SectionTitle'
import { SelectField } from './Field'

const outlineButton =
  'flex items-center justify-center gap-2 border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function ExportPanel() {
  const { state, artwork, outputText, withArtwork, renderAllFrames, frameCount, setStatus } = useStore()
  const { settings, actionError, source } = state

  const [ansiProfile, setAnsiProfile] = useState<AnsiProfile>('truecolor')
  const [pngScale, setPngScale] = useState(2)
  const [transparent, setTransparent] = useState(false)
  const [motionBusy, setMotionBusy] = useState('')
  const [motionError, setMotionError] = useState('')

  const isAnimation = source?.kind === 'animation'
  const isLive = source?.kind === 'live'
  // The craft-pattern exports serialize artwork.craft, which is rendered at the
  // DEFERRED settings, so they gate on the artwork, not the live mode. The block
  // appears as soon as a craft mode is selected OR the on-screen artwork already
  // carries a craft report, but the pattern buttons stay disabled (with a reason)
  // until that report exists - otherwise a click during a pending craft render
  // throws 'requires an artwork carrying a craft report'. Mode-specific exports
  // key off the report's own craft type so they match the artwork they build.
  const craftModeSelected = (CRAFT_IDS as readonly string[]).includes(settings.mode)
  const craftReport = artwork?.craft ?? null
  const showCraft = craftModeSelected || craftReport != null
  const craftPending = craftModeSelected && craftReport == null
  const webmSupported = isWebmRecordingSupported()
  const pngOptions = { scale: pngScale, transparent }

  const movieColumns = artwork?.columns ?? 0
  const overFrameCap = frameCount > MOVIE_FRAME_CAP
  const overColumnCap = movieColumns > MOVIE_COLUMN_CAP

  // Pre-download size preview for the HTML player, kept cheap: instead of
  // serializing every frame just to measure it, we price one representative
  // frame through estimateHtmlPlayerBytes and scale linearly by frame count.
  // Frozen during playback (the artwork changes every frame) so it never thrashes.
  const movieEstimateRef = useRef<number | null>(null)
  const movieEstimate = useMemo(() => {
    if (!isAnimation || !artwork || overFrameCap || overColumnCap) return null
    if (state.playing) return movieEstimateRef.current
    const body = artworkToHtmlBody(artwork)
    const withOne = estimateHtmlPlayerBytes([{ html: body }])
    const withNone = estimateHtmlPlayerBytes([])
    return Math.round(withNone + (withOne - withNone) * frameCount)
  }, [isAnimation, artwork, overFrameCap, overColumnCap, state.playing, frameCount])
  useEffect(() => {
    if (!state.playing) movieEstimateRef.current = movieEstimate
  }, [movieEstimate, state.playing])

  // motionBusy is set BEFORE renderAllFrames so both motion buttons disable for
  // the whole render+encode pass, and cleared in finally. On success a terminal
  // status is reported so the shared status line never freezes mid-render.
  const exportGif = async () => {
    setMotionError('')
    setMotionBusy('Rendering frames…')
    try {
      const result = await renderAllFrames()
      if (!result) return
      setMotionBusy('Encoding GIF…')
      const bytes = encodeGif(result.frames, result.durations, { background: settings.background, scale: 1, maxColors: 256 })
      downloadBlob(new Blob([bytes], { type: 'image/gif' }), 'glyphlab.gif')
      setStatus(`GIF downloaded - ${result.frames.length} frames`)
    } catch (error) {
      setMotionError(error instanceof Error ? error.message : 'GIF export failed.')
    } finally {
      setMotionBusy('')
    }
  }

  const exportWebm = async () => {
    setMotionError('')
    setMotionBusy('Rendering frames…')
    try {
      const result = await renderAllFrames()
      if (!result) return
      setMotionBusy('Recording WebM…')
      const blob = await recordWebm({ frames: result.frames, durations: result.durations, background: settings.background, scale: 2 })
      downloadBlob(blob, 'glyphlab.webm')
      setStatus(`WebM downloaded - ${result.frames.length} frames`)
    } catch (error) {
      setMotionError(error instanceof Error ? error.message : 'WebM recording failed.')
    } finally {
      setMotionBusy('')
    }
  }

  const exportTerminalScript = async () => {
    setMotionError('')
    setMotionBusy('Rendering frames…')
    try {
      const result = await renderAllFrames()
      if (!result) return
      setMotionBusy('Building terminal script…')
      const ansiFrames = result.frames.map((frame) => artworkToAnsi(frame, ansiProfile))
      const script = buildTerminalMovieScript(ansiFrames, result.durations, { loop: true, title: 'GlyphLab movie' })
      downloadBlob(new Blob([script], { type: 'application/x-sh;charset=utf-8' }), 'glyphlab-movie.sh')
      setStatus(`Terminal movie script downloaded - ${result.frames.length} frames`)
    } catch (error) {
      setMotionError(error instanceof Error ? error.message : 'Terminal movie export failed.')
    } finally {
      setMotionBusy('')
    }
  }

  const exportCast = async () => {
    setMotionError('')
    setMotionBusy('Rendering frames…')
    try {
      const result = await renderAllFrames()
      if (!result) return
      setMotionBusy('Building cast…')
      const ansiFrames = result.frames.map((frame) => artworkToAnsi(frame, ansiProfile))
      const first = result.frames[0]
      const cast = buildCastFile(ansiFrames, result.durations, { width: first.columns, height: first.rowCount, title: 'GlyphLab movie' })
      downloadBlob(new Blob([cast], { type: 'application/x-asciicast;charset=utf-8' }), 'glyphlab-movie.cast')
      setStatus(`asciinema cast downloaded - ${result.frames.length} frames`)
    } catch (error) {
      setMotionError(error instanceof Error ? error.message : 'Cast export failed.')
    } finally {
      setMotionBusy('')
    }
  }

  const exportHtmlPlayer = async () => {
    setMotionError('')
    setMotionBusy('Rendering frames…')
    try {
      const result = await renderAllFrames()
      if (!result) return
      setMotionBusy('Building HTML player…')
      const htmlFrames = result.frames.map((frame) => ({ html: artworkToHtmlBody(frame) }))
      const first = result.frames[0]
      const html = buildHtmlMoviePlayer(htmlFrames, result.durations, {
        columns: first.columns,
        rows: first.rowCount,
        background: settings.background,
        title: 'GlyphLab movie',
      })
      downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'glyphlab-movie.html')
      setStatus(`HTML player downloaded - ${result.frames.length} frames`)
    } catch (error) {
      setMotionError(error instanceof Error ? error.message : 'HTML player export failed.')
    } finally {
      setMotionBusy('')
    }
  }

  const busy = motionBusy.length > 0

  return (
    <div className="mt-8 border-t border-zinc-800 pt-6">
      <SectionTitle icon={Share2}>Export</SectionTitle>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          className="flex items-center justify-center gap-2 bg-amber-400 px-3 py-2.5 text-xs font-bold text-zinc-950 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          type="button"
          disabled={!artwork}
          onClick={() => void withArtwork(async () => { await navigator.clipboard.writeText(outputText) }, 'Text copied')}
        >
          <Copy aria-hidden="true" className="size-3.5" /> Copy text
        </button>
        <button
          className="flex items-center justify-center gap-2 border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs font-bold text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          type="button"
          disabled={!artwork}
          onClick={() => void withArtwork((current) => copyPng(current, settings.background, pngOptions), 'Image copied')}
        >
          <Clipboard aria-hidden="true" className="size-3.5" /> Copy image
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <SelectField id="png-scale" label="PNG scale" value={String(pngScale)} onChange={(value) => setPngScale(Number(value))}>
          <option value="1">1x</option>
          <option value="2">2x</option>
          <option value="4">4x</option>
        </SelectField>
        <label className="flex items-end justify-between gap-2 pb-2 text-xs font-medium text-zinc-300">
          Transparent
          <input className="size-4 accent-amber-400" type="checkbox" checked={transparent} onChange={(event) => setTransparent(event.target.checked)} />
        </label>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2">
        <button className={outlineButton} type="button" disabled={!artwork} onClick={() => void withArtwork((current) => downloadPng(current, settings.background, pngOptions), 'PNG downloaded')}>
          <Download aria-hidden="true" className="size-3" /> PNG
        </button>
        <button className={outlineButton} type="button" disabled={!artwork} onClick={() => void withArtwork(() => downloadText(outputText, 'glyphlab-art.txt'), 'TXT downloaded')}>
          <Download aria-hidden="true" className="size-3" /> TXT
        </button>
        <button className={outlineButton} type="button" disabled={!artwork} onClick={() => void withArtwork((current) => downloadSvg(current, settings.background), 'SVG downloaded')}>
          <Download aria-hidden="true" className="size-3" /> SVG
        </button>
        <button className={outlineButton} type="button" disabled={!artwork} onClick={() => void withArtwork((current) => downloadHtml(current, settings.background), 'HTML downloaded')}>
          <FileCode aria-hidden="true" className="size-3" /> HTML
        </button>
        <button className={outlineButton} type="button" disabled={!artwork} onClick={() => void withArtwork((current) => copyRichHtml(current, settings.background), 'Rich HTML copied')}>
          <Copy aria-hidden="true" className="size-3" /> Rich
        </button>
        <button className={outlineButton} type="button" disabled={!artwork} onClick={() => void withArtwork(async (current) => { await navigator.clipboard.writeText(toMarkdownFence(current)) }, 'Markdown copied')}>
          <Copy aria-hidden="true" className="size-3" /> MD
        </button>
      </div>

      <div className="mt-4 grid grid-cols-[1fr_auto] items-end gap-2">
        <SelectField id="ansi-profile" label="ANSI profile" value={ansiProfile} onChange={(value) => setAnsiProfile(value as AnsiProfile)}>
          <option value="truecolor">Truecolor (24-bit)</option>
          <option value="256">256 color</option>
          <option value="16">16 color</option>
          <option value="mono">Mono</option>
        </SelectField>
        <button className={outlineButton + ' py-[9px]'} type="button" disabled={!artwork} onClick={() => void withArtwork((current) => downloadAnsi(current, ansiProfile), 'ANSI downloaded')}>
          <Download aria-hidden="true" className="size-3" /> ANSI
        </button>
      </div>

      {showCraft && (
        <div className="mt-6">
          <p className="text-xs font-semibold text-zinc-400">Craft pattern</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button className={outlineButton} type="button" disabled={!craftReport} title={craftPending ? 'Rendering the craft pattern…' : 'Printable pattern chart with rulers and legend'} onClick={() => void withArtwork((current) => downloadBlob(new Blob([buildPatternChart(current, { format: 'html' })], { type: 'text/html;charset=utf-8' }), 'glyphlab-chart.html'), 'Pattern chart (HTML) downloaded')}>
              <Grid3x3 aria-hidden="true" className="size-3" /> Chart (HTML)
            </button>
            <button className={outlineButton} type="button" disabled={!craftReport} title={craftPending ? 'Rendering the craft pattern…' : 'Vector pattern chart with rulers and legend'} onClick={() => void withArtwork((current) => downloadBlob(new Blob([buildPatternChart(current, { format: 'svg' })], { type: 'image/svg+xml;charset=utf-8' }), 'glyphlab-chart.svg'), 'Pattern chart (SVG) downloaded')}>
              <Grid3x3 aria-hidden="true" className="size-3" /> Chart (SVG)
            </button>
          </div>

          {craftReport?.craft === 'mc' && (
            <>
              <button className={outlineButton + ' mt-2 w-full'} type="button" title="setblock function for Minecraft Java 1.13+ (capped at 96 x 96 blocks)" onClick={() => void withArtwork((current) => downloadText(buildMcFunction(current), 'glyphlab.mcfunction'), 'Minecraft function downloaded')}>
                <Boxes aria-hidden="true" className="size-3" /> .mcfunction
              </button>
              <p className="mt-1.5 text-[10px] leading-4 text-zinc-400">Builds a wall of setblock commands facing you. Capped at 96 x 96 blocks; larger patterns are refused with a note.</p>
            </>
          )}

          {craftReport?.craft === 'lego' && (
            <button className={outlineButton + ' mt-2 w-full'} type="button" title="BrickLink Wanted List of 1x1 plates (part 3024) by color" onClick={() => void withArtwork((current) => {
              if (!current.craft) throw new Error('This render has no bill of materials to export.')
              downloadBlob(new Blob([buildBrickLinkXml(current.craft)], { type: 'application/xml;charset=utf-8' }), 'glyphlab-bricklink.xml')
            }, 'BrickLink wanted list downloaded')}>
              <ToyBrick aria-hidden="true" className="size-3" /> BrickLink XML
            </button>
          )}

          {craftPending && (
            <p className="mt-2 text-[10px] leading-4 text-zinc-400">Rendering the craft pattern; the exports enable when it lands.</p>
          )}
        </div>
      )}

      <div className="mt-6">
        <p className="text-xs font-semibold text-zinc-400">Motion</p>
        {isAnimation ? (
          <>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button className={outlineButton} type="button" disabled={busy || !webmSupported} title={webmSupported ? 'Record the timeline to WebM' : 'WebM recording is not supported in this browser'} onClick={() => void exportWebm()}>
                <Film aria-hidden="true" className="size-3" /> WebM
              </button>
              <button className={outlineButton} type="button" disabled={busy} title="Export the timeline as an animated GIF" onClick={() => void exportGif()}>
                <Film aria-hidden="true" className="size-3" /> GIF
              </button>
            </div>

            <p className="mt-4 text-[11px] font-semibold text-zinc-400">Glyph movie</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <button className={outlineButton} type="button" disabled={busy || overFrameCap} title={overFrameCap ? `Over the ${MOVIE_FRAME_CAP}-frame movie cap` : 'Self-playing POSIX terminal script (.sh)'} onClick={() => void exportTerminalScript()}>
                <Terminal aria-hidden="true" className="size-3" /> Script
              </button>
              <button className={outlineButton} type="button" disabled={busy || overFrameCap || overColumnCap} title={overFrameCap ? `Over the ${MOVIE_FRAME_CAP}-frame movie cap` : overColumnCap ? `Over the ${MOVIE_COLUMN_CAP}-column movie cap` : 'asciinema v2 recording (.cast)'} onClick={() => void exportCast()}>
                <Clapperboard aria-hidden="true" className="size-3" /> Cast
              </button>
              <button className={outlineButton} type="button" disabled={busy || overFrameCap || overColumnCap} title={overFrameCap ? `Over the ${MOVIE_FRAME_CAP}-frame movie cap` : overColumnCap ? `Over the ${MOVIE_COLUMN_CAP}-column movie cap` : movieEstimate != null ? `Self-contained HTML player (~${formatBytes(movieEstimate)})` : 'Self-contained HTML player'} onClick={() => void exportHtmlPlayer()}>
                <MonitorPlay aria-hidden="true" className="size-3" /> Player
              </button>
            </div>

            <div className="mt-2 space-y-1">
              <p className="text-[10px] leading-4 text-zinc-400">
                {frameCount} frames. Movies embed the current ANSI profile ({ansiProfile}) and loop. HTML player{movieEstimate != null ? ` is about ${formatBytes(movieEstimate)}` : ''}.
              </p>
              {settings.mode !== 'pixels' && (
                <p className="text-[10px] leading-4 text-zinc-400">Terminal pixels is the recommended mode for terminal movies.</p>
              )}
              {overFrameCap && (
                <p className="text-[10px] leading-4 text-amber-300">This timeline has {frameCount} frames; movies cap at {MOVIE_FRAME_CAP}. Trim the source to export.</p>
              )}
              {overColumnCap && (
                <p className="text-[10px] leading-4 text-amber-300">At {movieColumns} columns the cast and HTML player exceed the {MOVIE_COLUMN_CAP}-column cap. Lower Resolution to enable them.</p>
              )}
            </div>
            {busy && <p className="mt-1 text-[11px] text-amber-300">{motionBusy}</p>}
          </>
        ) : isLive ? (
          <p className="mt-2 text-[10px] leading-4 text-zinc-400">Live camera preview cannot be recorded in this release.</p>
        ) : (
          <p className="mt-2 text-[10px] leading-4 text-zinc-400">Load an animation or a video to export WebM, GIF, and glyph movies.</p>
        )}
      </div>

      {(actionError || motionError) && (
        <p className="mt-3 flex gap-2 text-pretty text-xs text-red-400" role="alert">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {actionError || motionError}
        </p>
      )}
    </div>
  )
}
