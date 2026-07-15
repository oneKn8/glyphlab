import {
  Aperture,
  Blocks,
  Boxes,
  Braces,
  Check,
  CircleDot,
  Grip,
  Languages,
  LayoutGrid,
  Scissors,
  Shirt,
  Sparkles,
  Spline,
  SquareStack,
  ToyBrick,
  WandSparkles,
} from 'lucide-react'
import { cn } from '../lib/cn'
import type { GlyphMode } from '../lib/glyph-engine'
import { MODES, MODE_SECTIONS, useStore } from '../state/store'
import { SectionTitle } from './SectionTitle'

const MODE_ICONS: Record<GlyphMode, typeof Braces> = {
  ascii: Braces,
  contour: Spline,
  blocks: Blocks,
  braille: Grip,
  halftone: CircleDot,
  emoji: Sparkles,
  custom: WandSparkles,
  illusion: Aperture,
  pixels: SquareStack,
  lego: ToyBrick,
  perler: LayoutGrid,
  stitch: Scissors,
  knit: Shirt,
  mc: Boxes,
}

// The visual index (0-based) of a mode in the flat MODES order, which is also the
// number-key shortcut minus one. Only the first nine get a printed shortcut.
const MODE_INDEX = new Map(MODES.map((mode, index) => [mode.id, index]))

export function ModePicker() {
  const { state, changeMode } = useStore()
  return (
    <div className="mt-7">
      <SectionTitle icon={Languages}>Render language</SectionTitle>
      {/* One radiogroup spans every section: the sub-headings are presentational
          eyebrows, and because all inputs share a name they form a single native
          radio group whose arrow keys traverse all fourteen modes in order. */}
      <div className="mt-3 space-y-5" role="radiogroup" aria-label="Render language">
        {MODE_SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">{section.title}</p>
            <div className="mt-2 grid grid-cols-2 gap-2 xl:grid-cols-1">
              {section.modes.map((id) => {
                const mode = MODES.find((item) => item.id === id)
                if (!mode) return null
                const index = MODE_INDEX.get(id) ?? -1
                const Icon = MODE_ICONS[mode.id]
                const selected = state.settings.mode === mode.id
                return (
                  <label
                    key={mode.id}
                    className={cn(
                      'relative flex min-w-0 items-center gap-3 border px-3 py-2.5 text-left has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-amber-400',
                      selected ? 'border-amber-400 bg-amber-400 text-zinc-950' : 'border-zinc-800 bg-zinc-900/40 hover:border-zinc-600',
                    )}
                  >
                    <input
                      className="absolute inset-0 z-10 cursor-pointer opacity-0"
                      type="radio"
                      name="render-mode"
                      value={mode.id}
                      checked={selected}
                      onChange={() => changeMode(mode.id)}
                    />
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold">{mode.label}</span>
                      <span className={cn('hidden truncate text-[10px] xl:block', selected ? 'text-zinc-800' : 'text-zinc-400')}>{mode.short}</span>
                    </span>
                    {selected ? (
                      <Check aria-hidden="true" className="ml-auto hidden size-3.5 xl:block" />
                    ) : index < 9 ? (
                      <kbd className="ml-auto hidden border border-zinc-800 px-1 font-mono text-[9px] text-zinc-400 xl:block" aria-hidden="true">{index + 1}</kbd>
                    ) : null}
                  </label>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
