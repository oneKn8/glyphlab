import { memo, useEffect, useRef } from 'react'
import { FileImage, Radio } from 'lucide-react'
import { cn } from '../lib/cn'
import type { CraftId, GlyphArtwork } from '../lib/glyph-engine'
import { CRAFT_IDS, craftPainter, renderGlyphs } from '../lib/glyph-engine'
import { drawArtworkToCanvas, GLYPH_CELL_ASPECT } from '../lib/raster'
import { clampFrameIndex } from '../lib/animation'
import { useStore } from '../state/store'
import { FidelityMeter } from './FidelityMeter'
import { TransportBar } from './TransportBar'

function isCraftMode(mode: string): mode is CraftId {
  return (CRAFT_IDS as readonly string[]).includes(mode)
}

// Memoized: the span grid can be thousands of nodes, so it must re-render only
// when the artwork or background actually changes, not on every store tick
// (message target, status, action error) that re-renders the preview shell.
const ArtworkPreview = memo(function ArtworkPreview({ artwork, background }: { artwork: GlyphArtwork; background: string }) {
  const fontSize = Math.max(5, Math.min(13, 760 / Math.max(1, artwork.columns) / GLYPH_CELL_ASPECT))
  return (
    <div
      className="min-w-max select-text font-mono leading-none"
      style={{ fontSize: `${fontSize}px`, backgroundColor: background }}
      aria-label={`Generated glyph art, ${artwork.columns} columns by ${artwork.rowCount} rows`}
    >
      {artwork.rows.map((row, rowIndex) => (
        <div className="glyph-row" key={rowIndex}>
          {row.map((cell, cellIndex) => (
            <span key={cellIndex} style={cell.background ? { color: cell.color, backgroundColor: cell.background } : { color: cell.color }}>{cell.char}</span>
          ))}
        </div>
      ))}
    </div>
  )
})

const CANVAS_CLASS = 'max-h-[70dvh] max-w-full border border-zinc-700 object-contain shadow-2xl'

// Craft stills render on canvas through the craft's cell painter (studs, beads,
// X stitches, V chevrons, shaded blocks) instead of the DOM span grid, so the
// physical piece is visible. Scale 2 keeps the small shapes crisp on stills.
const CraftPreview = memo(function CraftPreview({ artwork, background, craft }: { artwork: GlyphArtwork; background: string; craft: CraftId }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    drawArtworkToCanvas(artwork, ctx, { background, scale: 2, cellPainter: craftPainter(craft) })
  }, [artwork, background, craft])
  return <canvas ref={canvasRef} className={CANVAS_CLASS} aria-label={`${craft} pattern preview, ${artwork.columns} by ${artwork.rowCount}`} />
})

export function PreviewStage() {
  const { state, artwork, fileInputRef, setPreviewMode, cameraFrameRef } = useStore()
  const { source, settings, previewMode } = state

  const animCanvasRef = useRef<HTMLCanvasElement>(null)
  const liveCanvasRef = useRef<HTMLCanvasElement>(null)
  const rawCanvasRef = useRef<HTMLCanvasElement>(null)

  const settingsRef = useRef(settings)
  settingsRef.current = settings

  // Animation art path: repaint the current frame's artwork onto the canvas. The
  // painter is chosen from the artwork's own craft report (the artwork renders at
  // deferred settings), not the live mode, so the cells never get painted with a
  // renderer that does not match the grid currently on screen.
  useEffect(() => {
    if (source?.kind !== 'animation' || previewMode !== 'art' || !artwork) return
    const canvas = animCanvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return
    const painter = artwork.craft ? craftPainter(artwork.craft.craft) : undefined
    drawArtworkToCanvas(artwork, ctx, { background: settings.background, scale: 1, cellPainter: painter })
  }, [artwork, source, previewMode, settings.background])

  // Live path: an rAF loop that renders only when a new camera frame arrives, so
  // it drops frames under load rather than queueing them. Craft modes plug their
  // painter in per frame, read from the settings ref.
  useEffect(() => {
    if (source?.kind !== 'live') return
    const canvas = liveCanvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let raf = 0
    let last: ImageData | null = null
    const loop = () => {
      const frame = cameraFrameRef.current
      if (frame && frame !== last) {
        last = frame
        if (previewMode === 'art') {
          const current = settingsRef.current
          const painter = isCraftMode(current.mode) ? craftPainter(current.mode) : undefined
          drawArtworkToCanvas(renderGlyphs(frame, current), ctx, { background: current.background, scale: 1, cellPainter: painter })
        } else {
          canvas.width = frame.width
          canvas.height = frame.height
          ctx.putImageData(frame, 0, 0)
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [source?.kind, previewMode, cameraFrameRef])

  // Raw source view for sources with no object URL (banner stills, video frames).
  useEffect(() => {
    if (previewMode !== 'source') return
    let image: ImageData | null = null
    if (source?.kind === 'still' && !source.previewUrl) image = source.imageData
    else if (source?.kind === 'animation' && !source.previewUrl) image = source.frames[clampFrameIndex(state.frameIndex, source.frames.length)] ?? null
    if (!image) return
    const canvas = rawCanvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    canvas.width = image.width
    canvas.height = image.height
    ctx.putImageData(image, 0, 0)
  }, [previewMode, source, state.frameIndex])

  const hasObjectPreview = (source?.kind === 'still' || source?.kind === 'animation') && !!source.previewUrl

  return (
    <section className="flex min-w-0 flex-col border-b border-zinc-800 bg-zinc-950 xl:h-full xl:min-h-0 xl:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <h1 className="text-balance text-sm font-bold">Signal preview</h1>
          {artwork && (
            <p className="mt-0.5 font-mono text-[10px] tabular-nums text-zinc-400">
              {artwork.columns} cols x {artwork.rowCount} rows · {artwork.columns * artwork.rowCount} cells
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <FidelityMeter />
          <div className="flex border border-zinc-800 p-0.5" aria-label="Preview view">
            {(['art', 'source'] as const).map((view) => (
              <button
                type="button"
                key={view}
                className={cn('px-3 py-1.5 text-[11px] font-semibold capitalize focus-visible:outline-2 focus-visible:outline-amber-400', previewMode === view ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400')}
                onClick={() => setPreviewMode(view)}
                aria-pressed={previewMode === view}
              >
                {view}
              </button>
            ))}
          </div>
        </div>
      </div>

      {source?.kind === 'animation' && <TransportBar />}

      <div className="checkerboard pane-scroll grid min-h-[440px] place-items-center overflow-auto p-4 sm:p-8 xl:min-h-0 xl:flex-1">
        {!source ? (
          <div className="max-w-sm border border-zinc-800 bg-zinc-950 p-8 text-center">
            <FileImage aria-hidden="true" className="mx-auto size-8 text-zinc-600" />
            <h2 className="mt-4 text-balance text-lg font-bold">Feed the rasterizer</h2>
            <p className="mt-2 text-pretty text-sm leading-6 text-zinc-400">Choose an image, animation, video, camera, or banner to begin generating editable art.</p>
            <button className="mt-5 bg-amber-400 px-4 py-2 text-sm font-bold text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" type="button" onClick={() => fileInputRef.current?.click()}>
              Choose image
            </button>
          </div>
        ) : source.kind === 'live' ? (
          <div className="relative">
            <canvas ref={liveCanvasRef} className={CANVAS_CLASS} aria-label="Live camera glyph preview" />
            {!cameraFrameRef.current && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <p className="flex items-center gap-2 text-xs text-zinc-400"><Radio aria-hidden="true" className="size-4" /> Waiting for the camera…</p>
              </div>
            )}
          </div>
        ) : source.kind === 'animation' ? (
          previewMode === 'art' ? (
            <canvas ref={animCanvasRef} className={CANVAS_CLASS} aria-label={`Animation frame, ${artwork?.columns ?? 0} by ${artwork?.rowCount ?? 0}`} />
          ) : hasObjectPreview ? (
            <img className={cn(CANVAS_CLASS, 'object-contain')} src={source.previewUrl} alt={`Source: ${source.name}`} />
          ) : (
            <canvas ref={rawCanvasRef} className={CANVAS_CLASS} aria-label={`Source frame: ${source.name}`} />
          )
        ) : previewMode === 'art' ? (
          artwork && (
            artwork.craft ? (
              <CraftPreview artwork={artwork} background={settings.background} craft={artwork.craft.craft} />
            ) : (
              <div className="border border-zinc-700 p-4 shadow-2xl" style={{ backgroundColor: settings.background }}>
                <ArtworkPreview artwork={artwork} background={settings.background} />
              </div>
            )
          )
        ) : hasObjectPreview ? (
          <img className={cn(CANVAS_CLASS, 'object-contain')} src={source.previewUrl} alt={`Source: ${source.name}`} />
        ) : (
          <canvas ref={rawCanvasRef} className={CANVAS_CLASS} aria-label={`Source: ${source.name}`} />
        )}
      </div>
    </section>
  )
}
