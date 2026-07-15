import { Activity } from 'lucide-react'
import { useStore } from '../state/store'

// Compact tone-fidelity readout for the preview header. The score is the
// correlation between rendered cell brightness and the source at the same grid,
// so it measures how well tone is preserved, not visual likeness.
const BASE_EXPLANATION =
  'Fidelity is how closely each rendered cell’s brightness tracks the source at the same grid. 100 means tone follows the source; low means the art keeps little of the original tone. It measures tone, not likeness.'

export function FidelityMeter() {
  const { artwork, fidelity, state } = useStore()
  if (!fidelity) return null

  // Colored-tile modes carry hue the tone score cannot see; derive craft from
  // the artwork (what the score was computed on), not the live mode selection.
  const explanation = artwork?.craft
    ? `${BASE_EXPLANATION} Craft tiles quantize hue to the ${artwork.craft.craft === 'mc' ? 'block' : 'physical'} palette, which tone alone cannot measure, so treat this as a rough guide.`
    : state.settings.mode === 'emoji'
      ? `${BASE_EXPLANATION} In Emoji mode the colored tiles carry hue as well as tone, so treat this as a rough guide.`
      : fidelity.meaningful
        ? BASE_EXPLANATION
        : `${BASE_EXPLANATION} This source is nearly flat, so the number is a defined convention rather than a real measurement.`

  return (
    <div
      className="flex items-center gap-2"
      role="group"
      aria-label={`Fidelity ${fidelity.score} out of 100, ${fidelity.label}. ${explanation}`}
      title={explanation}
    >
      <Activity aria-hidden="true" className="size-3.5 text-zinc-500" />
      <span className="hidden text-[10px] font-semibold uppercase tracking-wide text-zinc-400 sm:inline">Fidelity</span>
      <span className="h-1.5 w-14 overflow-hidden border border-zinc-800 bg-zinc-900" aria-hidden="true">
        <span className="block h-full bg-amber-400" style={{ width: `${fidelity.score}%` }} />
      </span>
      <span className="font-mono text-[11px] tabular-nums text-zinc-200">{fidelity.score}</span>
      <span className="hidden text-[10px] text-zinc-400 md:inline">{fidelity.label}</span>
    </div>
  )
}
