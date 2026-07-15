import { PanelTop } from 'lucide-react'
import { useStore } from '../state/store'

export function StatusBar() {
  const { state } = useStore()
  return (
    <header className="border-b border-zinc-800 bg-[#0c0d0d]">
      <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center border border-amber-400 bg-amber-400 text-zinc-950">
            <PanelTop aria-hidden="true" className="size-4" />
          </div>
          <div>
            <p className="text-sm font-bold">GlyphLab</p>
            <p className="font-mono text-[10px] text-zinc-500">IMAGE → CHARACTER SIGNAL</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-400" role="status" aria-live="polite">
          <span className="size-1.5 rounded-full bg-amber-400" />
          {state.status}
          <span className="hidden text-zinc-700 sm:inline">/</span>
          <span className="hidden text-zinc-500 sm:inline">Private by design</span>
        </div>
      </div>
    </header>
  )
}
