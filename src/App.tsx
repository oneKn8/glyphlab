import { useState } from 'react'
import { useStore } from './state/store'
import { StoreProvider } from './state/StoreProvider'
import { StatusBar } from './components/StatusBar'
import { SourcePanel } from './components/SourcePanel'
import { PreviewStage } from './components/PreviewStage'
import { TreatmentPanel } from './components/TreatmentPanel'
import { StyleGallery } from './components/StyleGallery'
import { PresetsPanel } from './components/PresetsPanel'
import { ExportPanel } from './components/ExportPanel'
import { AboutPanel } from './components/AboutPanel'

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
    <StoreProvider>
      <Workbench />
    </StoreProvider>
  )
}
