import { useEffect, useRef } from 'react'
import { Wand2 } from 'lucide-react'
import { DEFAULT_SETTINGS, renderGlyphs } from '../lib/glyph-engine'
import { applyStylePatch, STYLE_GALLERY } from '../lib/presets'
import { drawArtworkToCanvas } from '../lib/raster'
import { useStore } from '../state/store'
import { SectionTitle } from './SectionTitle'

const THUMB_COLUMNS = 34

export function StyleGallery() {
  const { applyStyle, galleryImage } = useStore()
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([])

  // Thumbnails recompute only when the source image changes, never on slider
  // moves, so dragging a control does not re-render eight previews.
  useEffect(() => {
    if (!galleryImage) return
    STYLE_GALLERY.forEach((style, index) => {
      const canvas = canvasRefs.current[index]
      const ctx = canvas?.getContext('2d')
      if (!ctx) return
      const settings = { ...applyStylePatch(DEFAULT_SETTINGS, style.patch), columns: THUMB_COLUMNS }
      drawArtworkToCanvas(renderGlyphs(galleryImage, settings), ctx, { background: settings.background, scale: 1 })
    })
  }, [galleryImage])

  return (
    <div className="mt-8 border-t border-zinc-800 pt-6">
      <SectionTitle icon={Wand2}>Style gallery</SectionTitle>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {STYLE_GALLERY.map((style, index) => (
          <button
            key={style.id}
            type="button"
            className="group flex flex-col border border-zinc-800 bg-zinc-900/40 text-left hover:border-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            onClick={() => applyStyle(style)}
            title={style.description}
          >
            <span className="checkerboard grid h-16 place-items-center overflow-hidden">
              <canvas ref={(element) => { canvasRefs.current[index] = element }} className="max-h-16 max-w-full object-contain" aria-hidden="true" />
            </span>
            <span className="border-t border-zinc-800 px-2 py-1.5 text-[11px] font-semibold text-zinc-200 group-hover:text-amber-300">{style.name}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-[10px] text-zinc-600">Thumbnails render from your current source. Applying a look is undoable.</p>
    </div>
  )
}
