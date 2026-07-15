import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

const SHORTCUTS: Array<[string, string]> = [
  ['1 – 9', 'Select a render language'],
  ['Ctrl / Cmd + Z', 'Undo the last settings change'],
  ['Ctrl / Cmd + Shift + Z', 'Redo'],
  ['Space', 'Play or pause when a timeline is loaded'],
  ['Left / Right arrows', 'Scrub frame by frame when the timeline is focused'],
]

const LIMITS: string[] = [
  'The paste-target fit is an estimate. Copy Image is the pixel-perfect option across Apple devices.',
  'Animated GIF export quantizes each frame to at most 256 colors, so gradients can band.',
  'Safari cannot decode animated images; those load as a single still frame instead.',
  'Structure mapping and canvas exports need a working 2D canvas; they fall back to density mapping when it is unavailable.',
  'Fidelity measures how well tone is preserved, not how much the art looks like the source.',
  'Craft palette colors on screen are approximations. The authoritative value to order by is the code shown in the bill of materials: the BrickLink color id, DMC floss code, Perler product code, or Minecraft block id, not the swatch.',
  'The Minecraft function targets Java Edition 1.13+ (flattened block ids) and is capped at 96 x 96 blocks.',
  'Glyph movies are capped at 240 frames and 140 columns; larger timelines must be trimmed or rendered at a lower resolution.',
  'The live camera preview cannot be recorded; load a video or animation to export motion.',
]

export function AboutPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className="about-dialog m-auto w-[min(92vw,44rem)] border border-zinc-700 bg-[#0c0d0d] p-0 text-zinc-200"
      onClose={onClose}
      onCancel={onClose}
      onClick={(event) => { if (event.target === dialogRef.current) onClose() }}
      aria-labelledby="about-title"
    >
      <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
        <h2 id="about-title" className="text-sm font-bold">About GlyphLab</h2>
        <button
          type="button"
          className="flex items-center gap-1 border border-zinc-800 px-2 py-1 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          onClick={onClose}
        >
          <X aria-hidden="true" className="size-3.5" /> Close
        </button>
      </div>

      <div className="pane-scroll max-h-[70vh] space-y-6 overflow-y-auto px-5 py-5 text-sm leading-6">
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Private by design</h3>
          <p className="mt-2 text-pretty text-zinc-300">
            Every pixel is processed inside your browser. Images, video frames, and live camera frames are
            decoded, sampled, and rendered on this device. Nothing is uploaded, there are no accounts, and
            there is no analytics or network call for your pixel data. Share links carry your settings only,
            never image data.
          </p>
        </section>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Keyboard shortcuts</h3>
          <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {SHORTCUTS.map(([keys, description]) => (
              <div key={keys} className="flex items-baseline justify-between gap-3 border-b border-zinc-900 pb-1.5">
                <dt><kbd className="border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">{keys}</kbd></dt>
                <dd className="text-right text-xs text-zinc-400">{description}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Honest limitations</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-zinc-400">
            {LIMITS.map((limit) => <li key={limit} className="text-pretty">{limit}</li>)}
          </ul>
        </section>
      </div>
    </dialog>
  )
}
