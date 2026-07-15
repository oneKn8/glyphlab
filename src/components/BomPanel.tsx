import { ClipboardList } from 'lucide-react'
import { CRAFT_PALETTES, CRAFT_IDS, type CraftId } from '../lib/glyph-engine'
import { useStore } from '../state/store'
import { SectionTitle } from './SectionTitle'

function isCraftMode(mode: string): mode is CraftId {
  return (CRAFT_IDS as readonly string[]).includes(mode)
}

// Bill of materials for craft renders: the physical size, the total piece count
// in the craft's own unit, and every used palette color with its swatch, name,
// ordering code, and count. All figures come straight from artwork.craft, the
// same record the pattern chart embeds, so the panel and the chart never drift.
export function BomPanel() {
  const { state, artwork } = useStore()
  const mode = state.settings.mode
  if (!isCraftMode(mode) || !artwork?.craft) return null

  const report = artwork.craft
  const unit = CRAFT_PALETTES[report.craft].unit

  return (
    <div className="mt-8 border-t border-zinc-800 pt-6">
      <SectionTitle icon={ClipboardList}>Bill of materials</SectionTitle>

      <dl className="mt-3 space-y-2">
        <div className="border border-zinc-800 bg-zinc-900/40 px-3 py-2">
          <dt className="text-[10px] uppercase tracking-[0.12em] text-zinc-500">Physical size</dt>
          <dd className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-200">{report.physical.label}</dd>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="border border-zinc-800 bg-zinc-900/40 px-3 py-2">
            <dt className="text-[10px] uppercase tracking-[0.12em] text-zinc-500">Total {unit}</dt>
            <dd className="mt-0.5 font-mono text-sm tabular-nums text-zinc-100">{report.totalCells.toLocaleString()}</dd>
          </div>
          <div className="border border-zinc-800 bg-zinc-900/40 px-3 py-2">
            <dt className="text-[10px] uppercase tracking-[0.12em] text-zinc-500">Colors</dt>
            <dd className="mt-0.5 font-mono text-sm tabular-nums text-zinc-100">{report.counts.length}</dd>
          </div>
        </div>
      </dl>

      <div className="mt-3 border border-zinc-800">
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 border-b border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
          <span className="w-3" aria-hidden="true" />
          <span>Color</span>
          <span className="text-right">Count</span>
        </div>
        <ul className="pane-scroll max-h-[18rem] divide-y divide-zinc-900 overflow-y-auto">
          {report.counts.map((color) => (
            <li key={color.code} className="grid grid-cols-[auto_1fr_auto] items-center gap-2 px-2.5 py-1.5">
              <span className="size-3 shrink-0 border border-black/40" style={{ backgroundColor: color.hex }} aria-hidden="true" />
              <span className="min-w-0">
                <span className="block truncate text-[11px] text-zinc-200">{color.name}</span>
                <span className="block truncate font-mono text-[9px] tabular-nums text-zinc-500">{color.code}</span>
              </span>
              <span className="font-mono text-[11px] tabular-nums text-zinc-300">{color.count.toLocaleString()}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-2 text-[10px] leading-4 text-zinc-500">
        Swatch colors are on-screen approximations. The {report.craft === 'lego' ? 'BrickLink color id' : report.craft === 'stitch' ? 'DMC floss code' : 'code'} is the value to order by.
      </p>
    </div>
  )
}
