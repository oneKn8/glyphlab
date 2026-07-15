import { FileImage } from 'lucide-react'
import { cn } from '../lib/cn'
import type { GlyphArtwork } from '../lib/glyph-engine'
import { useStore } from '../state/store'

function ArtworkPreview({ artwork, background }: { artwork: GlyphArtwork; background: string }) {
  const fontSize = Math.max(5, Math.min(13, 760 / Math.max(1, artwork.columns) / 0.62))
  return (
    <div
      className="min-w-max select-text font-mono leading-none"
      style={{ fontSize: `${fontSize}px`, backgroundColor: background }}
      aria-label={`Generated glyph art, ${artwork.columns} columns by ${artwork.rowCount} rows`}
    >
      {artwork.rows.map((row, rowIndex) => (
        <div className="glyph-row" key={rowIndex}>
          {row.map((cell, cellIndex) => (
            <span key={cellIndex} style={{ color: cell.color }}>{cell.char}</span>
          ))}
        </div>
      ))}
    </div>
  )
}

export function PreviewStage() {
  const { state, artwork, fileInputRef, setPreviewMode } = useStore()
  const { source, settings, previewMode } = state

  return (
    <section className="min-w-0 border-b border-zinc-800 bg-zinc-950 xl:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3 sm:px-6">
        <div>
          <h1 className="text-balance text-sm font-bold">Signal preview</h1>
          {artwork && (
            <p className="mt-0.5 font-mono text-[10px] tabular-nums text-zinc-500">
              {artwork.columns} cols × {artwork.rowCount} rows · {artwork.columns * artwork.rowCount} cells
            </p>
          )}
        </div>
        <div className="flex border border-zinc-800 p-0.5" aria-label="Preview view">
          {(['art', 'source'] as const).map((view) => (
            <button
              type="button"
              key={view}
              className={cn('px-3 py-1.5 text-[11px] font-semibold capitalize focus-visible:outline-2 focus-visible:outline-amber-400', previewMode === view ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-500')}
              onClick={() => setPreviewMode(view)}
              aria-pressed={previewMode === view}
            >
              {view}
            </button>
          ))}
        </div>
      </div>

      <div className="checkerboard grid min-h-[440px] place-items-center overflow-auto p-4 sm:p-8 xl:min-h-[calc(100dvh-125px)]">
        {source && artwork ? (
          previewMode === 'art' ? (
            <div className="border border-zinc-700 p-4 shadow-2xl" style={{ backgroundColor: settings.background }}>
              <ArtworkPreview artwork={artwork} background={settings.background} />
            </div>
          ) : (
            <img className="max-h-[70dvh] max-w-full border border-zinc-700 object-contain shadow-2xl" src={source.previewUrl} alt={`Source: ${source.name}`} />
          )
        ) : (
          <div className="max-w-sm border border-zinc-800 bg-zinc-950 p-8 text-center">
            <FileImage aria-hidden="true" className="mx-auto size-8 text-zinc-600" />
            <h2 className="mt-4 text-balance text-lg font-bold">Feed the rasterizer</h2>
            <p className="mt-2 text-pretty text-sm leading-6 text-zinc-500">Choose one image to begin generating editable text art.</p>
            <button className="mt-5 bg-amber-400 px-4 py-2 text-sm font-bold text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" type="button" onClick={() => fileInputRef.current?.click()}>
              Choose image
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
