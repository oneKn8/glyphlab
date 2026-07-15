import { useState } from 'react'
import { CircleAlert, Clipboard, Copy, Download, FileCode, Film, Share2 } from 'lucide-react'
import {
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
import { useStore } from '../state/store'
import { SectionTitle } from './SectionTitle'
import { SelectField } from './Field'

const outlineButton =
  'flex items-center justify-center gap-2 border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400'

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
  const webmSupported = isWebmRecordingSupported()
  const pngOptions = { scale: pngScale, transparent }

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
            <p className="mt-2 text-[10px] leading-4 text-zinc-400">
              {frameCount} frames. GIF quantizes each frame to at most 256 colors; WebM keeps full color where the codec allows.
            </p>
            {busy && <p className="mt-1 text-[11px] text-amber-300">{motionBusy}</p>}
          </>
        ) : isLive ? (
          <p className="mt-2 text-[10px] leading-4 text-zinc-400">Live camera preview cannot be recorded in this release.</p>
        ) : (
          <p className="mt-2 text-[10px] leading-4 text-zinc-400">Load an animation or a video to export WebM and GIF.</p>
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
