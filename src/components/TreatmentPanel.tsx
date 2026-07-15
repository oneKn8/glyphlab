import { Check, ChevronDown, CircleAlert, MessageCircle, SlidersHorizontal } from 'lucide-react'
import { cn } from '../lib/cn'
import type { DitherMode, RenderSettings } from '../lib/glyph-engine'
import { MESSAGE_TARGETS, type MessageTarget } from '../lib/message-safe'
import { useStore } from '../state/store'
import { RangeControl } from './RangeControl'
import { SectionTitle } from './SectionTitle'

export function TreatmentPanel() {
  const { state, update, applyMessageTarget, messageFit } = useStore()
  const { settings, messageTarget } = state

  return (
    <>
      <SectionTitle icon={SlidersHorizontal}>Treatment</SectionTitle>
      <div className="mt-4 space-y-5">
        <RangeControl id="columns" label="Resolution" value={settings.columns} min={8} max={settings.mode === 'emoji' ? 52 : 140} suffix=" col" onChange={(value) => update('columns', value)} />
        <RangeControl id="contrast" label="Contrast" value={settings.contrast} min={-50} max={80} suffix="%" onChange={(value) => update('contrast', value)} />
        <RangeControl id="brightness" label="Exposure" value={settings.brightness} min={-50} max={50} suffix="%" onChange={(value) => update('brightness', value)} />
        <RangeControl id="gamma" label="Gamma" value={settings.gamma} min={0.4} max={2.2} step={0.1} onChange={(value) => update('gamma', value)} />
        <RangeControl id="edge" label="Edge signal" value={settings.edge} min={0} max={100} suffix="%" onChange={(value) => update('edge', value)} />
        {settings.mode === 'braille' && (
          <RangeControl id="threshold" label="Dot threshold" value={Math.round(settings.threshold * 100)} min={10} max={90} suffix="%" onChange={(value) => update('threshold', value / 100)} />
        )}
        {settings.colorMode === 'source' && (
          <RangeControl id="saturation" label="Saturation" value={settings.saturation} min={0} max={160} suffix="%" onChange={(value) => update('saturation', value)} />
        )}
      </div>

      {settings.mode === 'custom' && (
        <div className="mt-6">
          <label htmlFor="custom-ramp" className="text-xs font-medium text-zinc-300">Glyph ramp · dark to light</label>
          <input
            id="custom-ramp"
            className="mt-2 w-full border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30"
            value={settings.customRamp}
            onChange={(event) => update('customRamp', event.target.value)}
            spellCheck="false"
          />
        </div>
      )}

      <div className="mt-7 grid grid-cols-2 gap-3">
        <label className="text-xs font-medium text-zinc-300">
          Dither
          <span className="relative mt-2 block">
            <select className="w-full appearance-none border border-zinc-700 bg-zinc-900 px-3 py-2 pr-8 text-xs outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30" value={settings.dither} onChange={(event) => update('dither', event.target.value as DitherMode)}>
              <option value="none">None</option>
              <option value="bayer">Bayer 4×4</option>
              <option value="floyd">Floyd–Steinberg</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-2.5 size-3.5 text-zinc-500" />
          </span>
        </label>
        <label className="text-xs font-medium text-zinc-300">
          Color
          <span className="relative mt-2 block">
            <select className="w-full appearance-none border border-zinc-700 bg-zinc-900 px-3 py-2 pr-8 text-xs outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30" value={settings.colorMode} onChange={(event) => update('colorMode', event.target.value as RenderSettings['colorMode'])} disabled={settings.mode === 'emoji'}>
              <option value="mono">Mono</option>
              <option value="source">Source</option>
              <option value="duotone">Duotone</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-2.5 size-3.5 text-zinc-500" />
          </span>
        </label>
      </div>

      <label className="mt-4 flex items-center justify-between gap-4 border border-zinc-800 px-3 py-2.5 text-xs text-zinc-300">
        Invert density
        <input className="size-4 accent-amber-400" type="checkbox" checked={settings.invert} onChange={(event) => update('invert', event.target.checked)} />
      </label>

      <div className="mt-8 border-t border-zinc-800 pt-6">
        <SectionTitle icon={MessageCircle}>Paste target</SectionTitle>
        <label htmlFor="message-target" className="sr-only">Message target</label>
        <div className="relative mt-3">
          <select id="message-target" className="w-full appearance-none border border-zinc-700 bg-zinc-900 px-3 py-2.5 pr-9 text-xs outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30" value={messageTarget} onChange={(event) => applyMessageTarget(event.target.value as MessageTarget)}>
            {Object.entries(MESSAGE_TARGETS).map(([id, target]) => <option key={id} value={id}>{target.label}</option>)}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3 size-3.5 text-zinc-500" />
        </div>
        {messageTarget !== 'off' && messageFit && (
          <div className={cn('mt-3 flex gap-2 border px-3 py-2.5 text-[11px]', messageFit.fits ? 'border-emerald-900 bg-emerald-950/30 text-emerald-400' : 'border-amber-800 bg-amber-950/30 text-amber-300')}>
            {messageFit.fits ? <Check aria-hidden="true" className="size-3.5 shrink-0" /> : <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />}
            <p className="text-pretty">
              {messageFit.fits ? 'Estimated to fit without wrapping.' : `May wrap by ${Math.ceil(messageFit.widest - messageFit.limit)} px. Lower resolution or copy as image.`}
            </p>
          </div>
        )}
        <p className="mt-2 text-pretty text-[10px] leading-4 text-zinc-600">Text fit is estimated. Copy Image is the pixel-perfect choice across Apple devices.</p>
      </div>
    </>
  )
}
