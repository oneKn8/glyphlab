import { Check, CircleAlert, MessageCircle, SlidersHorizontal } from 'lucide-react'
import { cn } from '../lib/cn'
import type { DitherMode, RenderSettings } from '../lib/glyph-engine'
import { CRAFT_IDS, CRAFT_PALETTES, PALETTE_IDS } from '../lib/glyph-engine'
import { MESSAGE_TARGETS, type MessageTarget } from '../lib/message-safe'
import { maxColumnsForMode, SETTING_RANGES } from '../lib/settings-guard'
import { useStore } from '../state/store'
import { RangeControl } from './RangeControl'
import { SectionTitle } from './SectionTitle'
import { SelectField } from './Field'

const AIDA_COUNTS = CRAFT_PALETTES.stitch.aidaCounts ?? [11, 14, 16, 18]

const PALETTE_LABELS: Record<string, string> = {
  terminal16: 'Terminal 16',
  xterm256: 'xterm 256',
  gameboy: 'Game Boy',
  cga16: 'CGA 16',
  popart: 'Pop art',
}

export function TreatmentPanel() {
  const { state, update, applyMessageTarget, messageFit } = useStore()
  const { settings, messageTarget, source } = state

  const supportsMapping = settings.mode === 'ascii' || settings.mode === 'custom'
  const isCraft = (CRAFT_IDS as readonly string[]).includes(settings.mode)
  // Slider ceiling tracks the real per-mode / per-source cap so the UI and the
  // commit-time clamp agree (craft canvases and emoji tiles cap lower than text).
  const columnMax = maxColumnsForMode(settings.mode, source?.kind ?? null)

  return (
    <>
      <SectionTitle icon={SlidersHorizontal}>Treatment</SectionTitle>
      <div className="mt-4 space-y-5">
        <RangeControl id="columns" label="Resolution" value={settings.columns} min={8} max={columnMax} suffix=" col" onChange={(value) => update('columns', value)} />
        <RangeControl id="contrast" label="Contrast" value={settings.contrast} min={SETTING_RANGES.contrast.min} max={SETTING_RANGES.contrast.max} suffix="%" onChange={(value) => update('contrast', value)} />
        <RangeControl id="brightness" label="Exposure" value={settings.brightness} min={SETTING_RANGES.brightness.min} max={SETTING_RANGES.brightness.max} suffix="%" onChange={(value) => update('brightness', value)} />
        <RangeControl id="gamma" label="Gamma" value={settings.gamma} min={SETTING_RANGES.gamma.min} max={SETTING_RANGES.gamma.max} step={0.1} onChange={(value) => update('gamma', value)} />
        <RangeControl id="edge" label="Edge signal" value={settings.edge} min={0} max={100} suffix="%" onChange={(value) => update('edge', value)} />
        {(settings.mode === 'braille' || settings.mode === 'halftone') && (
          <RangeControl id="threshold" label="Dot threshold" value={Math.round(settings.threshold * 100)} min={10} max={90} suffix="%" onChange={(value) => update('threshold', value / 100)} />
        )}
        {settings.colorMode === 'source' && (
          <RangeControl id="saturation" label="Saturation" value={settings.saturation} min={SETTING_RANGES.saturation.min} max={SETTING_RANGES.saturation.max} suffix="%" onChange={(value) => update('saturation', value)} />
        )}
      </div>

      {supportsMapping && (
        <div className="mt-6">
          <span className="text-xs font-medium text-zinc-300">Mapping</span>
          <div className="mt-2 flex border border-zinc-800 p-0.5" role="group" aria-label="Glyph mapping">
            {(['density', 'structure'] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={cn('flex-1 px-3 py-1.5 text-[11px] font-semibold capitalize focus-visible:outline-2 focus-visible:outline-amber-400', settings.mapping === option ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400')}
                aria-pressed={settings.mapping === option}
                onClick={() => update('mapping', option)}
              >
                {option}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] text-zinc-400">Structure matches glyph shapes to local detail, not just tone.</p>
        </div>
      )}

      {settings.mode === 'blocks' && (
        <div className="mt-6">
          <SelectField id="subcell" label="Detail" value={settings.subcell} onChange={(value) => update('subcell', value as RenderSettings['subcell'])}>
            <option value="1x1">1x1 · single cell</option>
            <option value="2x2">2x2 · quadrant blocks</option>
            <option value="2x3">2x3 · sextant blocks</option>
          </SelectField>
        </div>
      )}

      {settings.mode === 'custom' && (
        <div className="mt-6">
          <label htmlFor="custom-ramp" className="text-xs font-medium text-zinc-300">Glyph ramp · dark to light</label>
          <input
            id="custom-ramp"
            className="mt-2 w-full border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 outline-none focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/30"
            value={settings.customRamp}
            onChange={(event) => update('customRamp', event.target.value)}
            spellCheck="false"
          />
        </div>
      )}

      {settings.mode === 'stitch' && (
        <div className="mt-6">
          <SelectField id="aida-count" label="Aida count · stitches / inch" value={String(settings.aidaCount)} onChange={(value) => update('aidaCount', Number(value))}>
            {AIDA_COUNTS.map((count) => <option key={count} value={count}>{count}-count</option>)}
          </SelectField>
          <p className="mt-1.5 text-[10px] text-zinc-400">Higher counts pack more stitches per inch, so the finished piece is smaller.</p>
        </div>
      )}

      <div className="mt-7 grid grid-cols-2 gap-3">
        {/* Craft renderers quantize straight to their physical palette, so dither
            and the color mode have no effect there; both are disabled to keep
            every visible control load-bearing. */}
        <SelectField id="dither" label="Dither" value={settings.dither} disabled={isCraft} onChange={(value) => update('dither', value as DitherMode)}>
          <optgroup label="Ordered">
            <option value="none">None</option>
            <option value="bayer">Bayer 4x4</option>
            <option value="bluenoise">Blue noise</option>
          </optgroup>
          <optgroup label="Error diffusion">
            <option value="floyd">Floyd-Steinberg</option>
            <option value="atkinson">Atkinson</option>
            <option value="jarvis">Jarvis</option>
            <option value="stucki">Stucki</option>
            <option value="sierra">Sierra</option>
            <option value="burkes">Burkes</option>
          </optgroup>
        </SelectField>
        <SelectField id="color" label="Color" value={settings.colorMode} disabled={settings.mode === 'emoji' || isCraft} onChange={(value) => update('colorMode', value as RenderSettings['colorMode'])}>
          <option value="mono">Mono</option>
          <option value="source">Source</option>
          <option value="duotone">Duotone</option>
          <option value="palette">Palette</option>
        </SelectField>
      </div>
      {isCraft && (
        <p className="mt-1.5 text-[10px] text-zinc-400">This craft quantizes to its physical palette; dither and color mode do not apply.</p>
      )}

      {settings.colorMode === 'palette' && settings.mode !== 'emoji' && !isCraft && (
        <div className="mt-4">
          <SelectField id="palette" label="Palette" value={settings.palette} onChange={(value) => update('palette', value)}>
            {PALETTE_IDS.map((id) => <option key={id} value={id}>{PALETTE_LABELS[id] ?? id}</option>)}
          </SelectField>
        </div>
      )}

      {(settings.colorMode === 'duotone' || settings.mode === 'illusion' || settings.mode === 'halftone' || settings.mode === 'contour') && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label htmlFor="fg" className="text-xs font-medium text-zinc-300">
            Foreground
            <input id="fg" type="color" className="mt-2 h-9 w-full cursor-pointer border border-zinc-700 bg-zinc-900" value={settings.foreground} onChange={(event) => update('foreground', event.target.value)} />
          </label>
          <label htmlFor="bg" className="text-xs font-medium text-zinc-300">
            Background
            <input id="bg" type="color" className="mt-2 h-9 w-full cursor-pointer border border-zinc-700 bg-zinc-900" value={settings.background} onChange={(event) => update('background', event.target.value)} />
          </label>
        </div>
      )}

      <div className="mt-4 space-y-2">
        <label className="flex items-center justify-between gap-4 border border-zinc-800 px-3 py-2.5 text-xs text-zinc-300">
          Auto levels
          <input className="size-4 accent-amber-400" type="checkbox" checked={settings.autoLevels} onChange={(event) => update('autoLevels', event.target.checked)} />
        </label>
        <label className="flex items-center justify-between gap-4 border border-zinc-800 px-3 py-2.5 text-xs text-zinc-300">
          Invert density
          <input className="size-4 accent-amber-400" type="checkbox" checked={settings.invert} onChange={(event) => update('invert', event.target.checked)} />
        </label>
      </div>

      <div className="mt-8 border-t border-zinc-800 pt-6">
        <SectionTitle icon={MessageCircle}>Paste target</SectionTitle>
        <div className="mt-3">
          <SelectField id="message-target" label="Screen width" value={messageTarget} onChange={(value) => applyMessageTarget(value as MessageTarget)}>
            {Object.entries(MESSAGE_TARGETS).map(([id, target]) => <option key={id} value={id}>{target.label}</option>)}
          </SelectField>
        </div>
        {messageTarget !== 'off' && messageFit && (
          <div className={cn('mt-3 flex gap-2 border px-3 py-2.5 text-[11px]', messageFit.fits ? 'border-emerald-900 bg-emerald-950/30 text-emerald-400' : 'border-amber-800 bg-amber-950/30 text-amber-300')}>
            {messageFit.fits ? <Check aria-hidden="true" className="size-3.5 shrink-0" /> : <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />}
            <p className="text-pretty">
              {messageFit.fits ? 'Estimated to fit without wrapping.' : `May wrap by ${Math.ceil(messageFit.widest - messageFit.limit)} px. Lower resolution or copy as image.`}
            </p>
          </div>
        )}
        <p className="mt-2 text-pretty text-[10px] leading-4 text-zinc-400">
          Text fit is estimated. Copy Image is the pixel-perfect choice across Apple devices.
          {source?.kind === 'animation' && ' On animations this targets the current frame’s text export.'}
        </p>
      </div>
    </>
  )
}
