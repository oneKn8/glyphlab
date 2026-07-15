import { Info, Link2, PanelTop, Redo2, Undo2 } from 'lucide-react'
import { useStore } from '../state/store'

const iconButton =
  'flex items-center gap-1.5 border border-zinc-800 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300 hover:border-zinc-600 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400'

export function StatusBar({ onOpenAbout }: { onOpenAbout: () => void }) {
  const { state, undo, redo, copyShareLink } = useStore()

  return (
    <header className="border-b border-zinc-800 bg-[#0c0d0d]">
      <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center border border-amber-400 bg-amber-400 text-zinc-950">
            <PanelTop aria-hidden="true" className="size-4" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight">GlyphLab</p>
            <p className="font-mono text-[10px] tracking-[0.14em] text-zinc-500">IMAGE TO CHARACTER SIGNAL</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" className={iconButton} onClick={undo} disabled={!state.canUndo}>
            <Undo2 aria-hidden="true" className="size-3.5" /> Undo
          </button>
          <button type="button" className={iconButton} onClick={redo} disabled={!state.canRedo}>
            <Redo2 aria-hidden="true" className="size-3.5" /> Redo
          </button>
          <button type="button" className={iconButton} onClick={() => void copyShareLink()}>
            <Link2 aria-hidden="true" className="size-3.5" /> Share
          </button>
          <button type="button" className={iconButton} onClick={onOpenAbout}>
            <Info aria-hidden="true" className="size-3.5" /> About
          </button>
        </div>
      </div>
      <p className="flex items-center gap-2 border-t border-zinc-900 px-4 py-1.5 text-xs text-zinc-400 sm:px-6" role="status" aria-live="polite">
        <span aria-hidden="true" className="size-1.5 shrink-0 bg-amber-400" />
        <span className="truncate">{state.status}</span>
        <span className="ml-auto hidden shrink-0 text-zinc-600 sm:inline">Private by design · nothing is uploaded</span>
      </p>
    </header>
  )
}
