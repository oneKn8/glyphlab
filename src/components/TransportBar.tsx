import { Pause, Play, Repeat, SkipBack, SkipForward } from 'lucide-react'
import { cn } from '../lib/cn'
import { useStore } from '../state/store'

export function TransportBar() {
  const { state, frameCount, setFrameIndex, togglePlay, setLoop, step } = useStore()
  const { frameIndex, playing, loop, fps } = state
  const maxIndex = Math.max(0, frameCount - 1)

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-zinc-800 bg-[#0c0d0d] px-4 py-2 sm:px-6">
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="flex items-center gap-1 border border-zinc-800 px-2 py-1.5 text-[11px] text-zinc-300 hover:border-zinc-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          onClick={() => step(-1)}
        >
          <SkipBack aria-hidden="true" className="size-3.5" /> Prev
        </button>
        <button
          type="button"
          className="flex items-center gap-1.5 bg-amber-400 px-3 py-1.5 text-[11px] font-bold text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          onClick={togglePlay}
          aria-pressed={playing}
        >
          {playing ? <Pause aria-hidden="true" className="size-3.5" /> : <Play aria-hidden="true" className="size-3.5" />}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          className="flex items-center gap-1 border border-zinc-800 px-2 py-1.5 text-[11px] text-zinc-300 hover:border-zinc-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          onClick={() => step(1)}
        >
          Next <SkipForward aria-hidden="true" className="size-3.5" />
        </button>
      </div>

      <div className="flex min-w-[140px] flex-1 items-center gap-3">
        <label htmlFor="scrub" className="sr-only">Scrub timeline</label>
        <input
          id="scrub"
          className="range block w-full"
          type="range"
          min={0}
          max={maxIndex}
          step={1}
          value={Math.min(frameIndex, maxIndex)}
          onChange={(event) => setFrameIndex(Number(event.target.value))}
        />
        <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">{Math.min(frameIndex, maxIndex) + 1}/{frameCount}</span>
      </div>

      <button
        type="button"
        className={cn(
          'flex items-center gap-1 border px-2 py-1.5 text-[11px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400',
          loop ? 'border-amber-400 bg-amber-400/10 text-amber-300' : 'border-zinc-800 text-zinc-400 hover:border-zinc-600',
        )}
        onClick={() => setLoop(!loop)}
        aria-pressed={loop}
      >
        <Repeat aria-hidden="true" className="size-3.5" /> Loop
      </button>

      {fps > 0 && <span className="font-mono text-[10px] tabular-nums text-zinc-600">{fps} fps ingest</span>}
    </div>
  )
}
