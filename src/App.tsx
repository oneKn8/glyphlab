import { useStore } from './state/store'
import { StoreProvider } from './state/StoreProvider'
import { StatusBar } from './components/StatusBar'
import { SourcePanel } from './components/SourcePanel'
import { PreviewStage } from './components/PreviewStage'
import { TreatmentPanel } from './components/TreatmentPanel'
import { ExportPanel } from './components/ExportPanel'

function Workbench() {
  const { handlePaste } = useStore()
  return (
    <div className="min-h-dvh bg-[#0c0d0d] text-zinc-100" onPaste={handlePaste}>
      <StatusBar />
      <main className="mx-auto grid max-w-[1800px] grid-cols-1 xl:grid-cols-[270px_minmax(0,1fr)_320px]">
        <SourcePanel />
        <PreviewStage />
        <aside className="border-zinc-800 bg-[#0c0d0d] p-4 sm:p-6 xl:border-l">
          <TreatmentPanel />
          <ExportPanel />
        </aside>
      </main>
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
