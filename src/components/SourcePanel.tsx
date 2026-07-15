import { type ChangeEvent } from 'react'
import { CircleAlert, Image as ImageIcon, Upload } from 'lucide-react'
import { cn } from '../lib/cn'
import { useStore } from '../state/store'
import { SectionTitle } from './SectionTitle'
import { ModePicker } from './ModePicker'

export function SourcePanel() {
  const { state, fileInputRef, loadFile, loadDemo, setDragActive, handleDrop } = useStore()
  const { source, dragActive, sourceError } = state

  return (
    <aside className="border-b border-zinc-800 p-4 sm:p-6 xl:border-b-0 xl:border-r">
      <SectionTitle icon={ImageIcon}>Source</SectionTitle>
      <div
        className={cn(
          'mt-3 border border-dashed p-3 outline-none focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/30',
          dragActive ? 'border-amber-400 bg-amber-400/5' : 'border-zinc-700 bg-zinc-900/50',
        )}
        onDragEnter={(event) => { event.preventDefault(); setDragActive(true) }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
      >
        {source ? (
          <div className="flex items-center gap-3 xl:block">
            <img className="size-16 shrink-0 object-cover grayscale xl:h-32 xl:w-full" src={source.previewUrl} alt="Current source preview" />
            <div className="min-w-0 xl:mt-3">
              <p className="truncate text-xs font-semibold">{source.name}</p>
              <p className="mt-1 font-mono text-[10px] tabular-nums text-zinc-500">{source.width} × {source.height} px</p>
              <button
                className="mt-2 text-xs font-semibold text-amber-400 underline decoration-zinc-700 underline-offset-4 hover:decoration-amber-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400"
                type="button"
                onClick={() => fileInputRef.current?.click()}
              >
                Replace image
              </button>
            </div>
          </div>
        ) : (
          <button className="w-full py-5 text-center" type="button" onClick={() => fileInputRef.current?.click()}>
            <Upload aria-hidden="true" className="mx-auto size-5 text-amber-400" />
            <span className="mt-3 block text-sm font-semibold">Drop or choose an image</span>
            <span className="mt-1 block text-xs text-zinc-500">PNG, JPEG, WebP · 20 MB max</span>
          </button>
        )}
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={(event: ChangeEvent<HTMLInputElement>) => void loadFile(event.target.files?.[0])}
          aria-label="Choose source image"
        />
      </div>
      <p className="mt-2 text-[11px] text-zinc-600">Drop, browse, or paste an image anywhere.</p>
      {sourceError && (
        <p className="mt-2 flex gap-2 text-pretty text-xs text-red-400" role="alert">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {sourceError}
        </p>
      )}

      <ModePicker />

      <div className="mt-7 hidden xl:block">
        <p className="text-xs font-semibold text-zinc-400">No image handy?</p>
        <div className="mt-2 flex gap-2">
          {(['face', 'landscape', 'orb'] as const).map((demo) => (
            <button
              key={demo}
              type="button"
              className="border border-zinc-800 px-2 py-1.5 text-[10px] capitalize text-zinc-500 hover:border-zinc-600 hover:text-zinc-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              onClick={() => loadDemo(demo)}
            >
              {demo}
            </button>
          ))}
        </div>
      </div>
    </aside>
  )
}
