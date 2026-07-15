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
    <div className="min-h-dvh bg-[#0c0d0d] text-zinc-100" onPaste={handlePaste}>
      <StatusBar onOpenAbout={() => setAboutOpen(true)} />
      <main className="mx-auto grid max-w-[1800px] grid-cols-1 xl:grid-cols-[280px_minmax(0,1fr)_340px]">
        <SourcePanel />
        <PreviewStage />
        <aside className="border-zinc-800 bg-[#0c0d0d] p-4 sm:p-6 xl:border-l">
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
