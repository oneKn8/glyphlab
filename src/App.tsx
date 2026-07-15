import { Component, useState, type ReactNode } from 'react'
import { useStore } from './state/store'
import { StoreProvider } from './state/StoreProvider'
import { StatusBar } from './components/StatusBar'
import { SourcePanel } from './components/SourcePanel'
import { PreviewStage } from './components/PreviewStage'
import { TreatmentPanel } from './components/TreatmentPanel'
import { BomPanel } from './components/BomPanel'
import { StyleGallery } from './components/StyleGallery'
import { PresetsPanel } from './components/PresetsPanel'
import { ExportPanel } from './components/ExportPanel'
import { AboutPanel } from './components/AboutPanel'

// Last-resort recovery: clear only this app's own localStorage keys so a poisoned
// session or preset that somehow slipped past the settings guard cannot wedge the
// workbench across reloads. Nothing else in storage is touched.
function clearWorkbenchStorage() {
  try {
    const keys: string[] = []
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index)
      if (key && key.startsWith('glyphlab.')) keys.push(key)
    }
    for (const key of keys) window.localStorage.removeItem(key)
  } catch {
    // Storage may be unavailable; the reload alone still resets in-memory state.
  }
}

// A class boundary is the only way to catch render-phase errors. It renders a
// plain fallback with a single recovery action rather than a white screen.
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state: { failed: boolean } = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  private handleReset = () => {
    clearWorkbenchStorage()
    window.location.reload()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="grid min-h-dvh place-items-center bg-[#0c0d0d] p-6 text-zinc-100">
        <div className="max-w-md border border-zinc-800 bg-zinc-950 p-8 text-center">
          <h1 className="text-balance text-lg font-bold">The workbench hit a snag</h1>
          <p className="mt-2 text-pretty text-sm leading-6 text-zinc-400">
            Something in your saved settings could not be loaded. Reset the workbench to clear stored settings and start
            fresh. Your images were never uploaded, and nothing else on this device is affected.
          </p>
          <button
            type="button"
            className="mt-5 bg-amber-400 px-4 py-2 text-sm font-bold text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            onClick={this.handleReset}
          >
            Reset workbench
          </button>
        </div>
      </div>
    )
  }
}

function Workbench() {
  const { handlePaste } = useStore()
  const [aboutOpen, setAboutOpen] = useState(false)

  return (
    <div
      className="flex min-h-dvh flex-col bg-[#0c0d0d] text-zinc-100 xl:h-dvh xl:min-h-0 xl:overflow-hidden"
      onPaste={handlePaste}
    >
      <StatusBar onOpenAbout={() => setAboutOpen(true)} />
      <main className="mx-auto grid w-full max-w-[1800px] flex-1 grid-cols-1 xl:min-h-0 xl:grid-cols-[280px_minmax(0,1fr)_340px] xl:grid-rows-1">
        <SourcePanel />
        <PreviewStage />
        <aside className="pane-scroll relative border-zinc-800 bg-[#0c0d0d] p-4 sm:p-6 xl:h-full xl:overflow-y-auto xl:border-l">
          <TreatmentPanel />
          <BomPanel />
          <StyleGallery />
          <PresetsPanel />
          <ExportPanel />
        </aside>
      </main>
      <AboutPanel open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <Workbench />
      </StoreProvider>
    </ErrorBoundary>
  )
}
