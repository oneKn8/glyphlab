import { Clipboard, CircleAlert, Copy, Download, Share2 } from 'lucide-react'
import {
  copyPng,
  downloadAnsi,
  downloadPng,
  downloadSvg,
  downloadText,
} from '../lib/exporters'
import { useStore } from '../state/store'
import { SectionTitle } from './SectionTitle'

export function ExportPanel() {
  const { state, artwork, outputText, withArtwork } = useStore()
  const { settings, actionError } = state

  return (
    <div className="mt-8 border-t border-zinc-800 pt-6">
      <SectionTitle icon={Share2}>Export</SectionTitle>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          className="flex items-center justify-center gap-2 bg-amber-400 px-3 py-2.5 text-xs font-bold text-zinc-950 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          type="button"
          disabled={!artwork}
          onClick={() => void withArtwork(async () => navigator.clipboard.writeText(outputText), 'Text copied')}
        >
          <Copy aria-hidden="true" className="size-3.5" /> Copy text
        </button>
        <button
          className="flex items-center justify-center gap-2 border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs font-bold text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          type="button"
          disabled={!artwork}
          onClick={() => void withArtwork((current) => copyPng(current, settings.background), 'Image copied')}
        >
          <Clipboard aria-hidden="true" className="size-3.5" /> Copy image
        </button>
        <button className="flex items-center justify-center gap-2 border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" type="button" disabled={!artwork} onClick={() => void withArtwork((current) => downloadPng(current, settings.background), 'PNG downloaded')}>
          <Download aria-hidden="true" className="size-3" /> PNG
        </button>
        <button className="flex items-center justify-center gap-2 border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" type="button" disabled={!artwork} onClick={() => void withArtwork(() => downloadText(outputText, 'glyphlab-art.txt'), 'TXT downloaded')}>
          <Download aria-hidden="true" className="size-3" /> TXT
        </button>
        <button className="flex items-center justify-center gap-2 border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" type="button" disabled={!artwork} onClick={() => void withArtwork((current) => downloadSvg(current, settings.background), 'SVG downloaded')}>
          <Download aria-hidden="true" className="size-3" /> SVG
        </button>
        <button className="flex items-center justify-center gap-2 border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" type="button" disabled={!artwork} onClick={() => void withArtwork((current) => downloadAnsi(current), 'ANSI downloaded')}>
          <Download aria-hidden="true" className="size-3" /> ANSI
        </button>
      </div>
      {actionError && (
        <p className="mt-3 flex gap-2 text-pretty text-xs text-red-400" role="alert">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {actionError}
        </p>
      )}
    </div>
  )
}
