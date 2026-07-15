import { useDeferredValue, useMemo, useRef, useState, type ChangeEvent, type ClipboardEvent, type DragEvent } from 'react'
import {
  Aperture,
  Blocks,
  Braces,
  Check,
  ChevronDown,
  CircleAlert,
  Clipboard,
  Copy,
  Download,
  FileImage,
  Image as ImageIcon,
  MessageCircle,
  PanelTop,
  ScanLine,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Upload,
  WandSparkles,
} from 'lucide-react'
import { cn } from './lib/cn'
import {
  DEFAULT_SETTINGS,
  renderGlyphs,
  type DitherMode,
  type GlyphArtwork,
  type GlyphMode,
  type RenderSettings,
} from './lib/glyph-engine'
import {
  copyPng,
  downloadAnsi,
  downloadPng,
  downloadSvg,
  downloadText,
} from './lib/exporters'
import {
  columnsForMessageTarget,
  estimateMessageFit,
  MESSAGE_TARGETS,
  toMessageSafeText,
  type MessageTarget,
} from './lib/message-safe'

type SourceImage = {
  name: string
  imageData: ImageData
  previewUrl: string
  width: number
  height: number
}

const MODES: Array<{
  id: GlyphMode
  label: string
  short: string
  icon: typeof Braces
}> = [
  { id: 'ascii', label: 'ASCII', short: 'Classic density ramp', icon: Braces },
  { id: 'blocks', label: 'Blocks', short: 'Unicode shades', icon: Blocks },
  { id: 'braille', label: 'Braille', short: '2×4 micro-pixels', icon: ScanLine },
  { id: 'emoji', label: 'Emoji', short: 'Color mosaic', icon: Sparkles },
  { id: 'custom', label: 'Custom', short: 'Your glyph ramp', icon: WandSparkles },
  { id: 'illusion', label: 'Illusion', short: 'Squint to reveal', icon: Aperture },
]

const MODE_DEFAULTS: Record<GlyphMode, Partial<RenderSettings>> = {
  ascii: { columns: 72, dither: 'none', contrast: 12, threshold: 0.5 },
  blocks: { columns: 64, dither: 'bayer', contrast: 18, threshold: 0.5 },
  braille: { columns: 64, dither: 'floyd', contrast: 20, threshold: 0.5 },
  emoji: { columns: 28, dither: 'none', contrast: 8, colorMode: 'source' },
  custom: { columns: 64, dither: 'none', contrast: 14 },
  illusion: { columns: 72, dither: 'bayer', contrast: 36, edge: 18 },
}

function RangeControl({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  onChange: (value: number) => void
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4">
        <label htmlFor={id} className="text-xs font-medium text-zinc-300">{label}</label>
        <output htmlFor={id} className="font-mono text-[11px] tabular-nums text-zinc-500">
          {value}{suffix}
        </output>
      </div>
      <input
        id={id}
        className="range block w-full"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  )
}

function SectionTitle({ icon: Icon, children }: { icon: typeof SlidersHorizontal; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-xs font-semibold uppercase text-zinc-500">
      <Icon aria-hidden="true" className="size-3.5" />
      {children}
    </h2>
  )
}

function makeDemo(kind: 'face' | 'landscape' | 'orb'): SourceImage {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 560
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = kind === 'landscape' ? '#f4e6c8' : '#101112'
  context.fillRect(0, 0, canvas.width, canvas.height)

  if (kind === 'face') {
    context.fillStyle = '#d6a976'
    context.beginPath()
    context.ellipse(360, 285, 170, 215, 0, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#292524'
    context.beginPath()
    context.arc(360, 168, 175, Math.PI, Math.PI * 2)
    context.lineTo(520, 265)
    context.quadraticCurveTo(420, 205, 360, 218)
    context.quadraticCurveTo(275, 195, 200, 270)
    context.closePath()
    context.fill()
    context.fillStyle = '#18181b'
    context.beginPath(); context.ellipse(300, 292, 18, 11, 0, 0, Math.PI * 2); context.fill()
    context.beginPath(); context.ellipse(420, 292, 18, 11, 0, 0, Math.PI * 2); context.fill()
    context.strokeStyle = '#7c4a35'
    context.lineWidth = 8
    context.beginPath(); context.arc(360, 363, 58, 0.2, Math.PI - 0.2); context.stroke()
    context.fillStyle = '#e5c7a4'
    context.beginPath(); context.ellipse(345, 330, 18, 26, 0, 0, Math.PI * 2); context.fill()
  } else if (kind === 'landscape') {
    context.fillStyle = '#f59e0b'
    context.beginPath(); context.arc(530, 135, 64, 0, Math.PI * 2); context.fill()
    context.fillStyle = '#0f766e'
    context.beginPath(); context.moveTo(0, 410); context.lineTo(190, 180); context.lineTo(350, 410); context.fill()
    context.fillStyle = '#155e75'
    context.beginPath(); context.moveTo(185, 410); context.lineTo(430, 120); context.lineTo(720, 410); context.fill()
    context.fillStyle = '#f4e6c8'
    context.beginPath(); context.moveTo(350, 215); context.lineTo(430, 120); context.lineTo(512, 215); context.lineTo(460, 190); context.lineTo(430, 230); context.lineTo(400, 190); context.fill()
    context.fillStyle = '#1c1917'
    context.fillRect(0, 410, 720, 150)
    context.strokeStyle = '#fbbf24'
    context.lineWidth = 4
    for (let y = 442; y < 540; y += 24) {
      context.beginPath(); context.moveTo(0, y); context.quadraticCurveTo(360, y - 18, 720, y); context.stroke()
    }
  } else {
    context.fillStyle = '#fbbf24'
    context.beginPath(); context.arc(360, 280, 180, 0, Math.PI * 2); context.fill()
    context.fillStyle = '#0c0d0d'
    context.beginPath(); context.arc(420, 230, 180, 0, Math.PI * 2); context.fill()
    context.strokeStyle = '#f4f4f5'
    context.lineWidth = 8
    context.beginPath(); context.arc(360, 280, 220, 0, Math.PI * 2); context.stroke()
    for (let i = 0; i < 22; i += 1) {
      const x = (i * 167) % 680 + 20
      const y = (i * 97) % 520 + 20
      context.fillStyle = i % 3 === 0 ? '#f4f4f5' : '#71717a'
      context.fillRect(x, y, i % 3 === 0 ? 4 : 2, i % 3 === 0 ? 4 : 2)
    }
  }

  return {
    name: `${kind}-study.png`,
    imageData: context.getImageData(0, 0, canvas.width, canvas.height),
    previewUrl: canvas.toDataURL('image/png'),
    width: canvas.width,
    height: canvas.height,
  }
}

async function decodeFile(file: File): Promise<SourceImage> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file such as PNG, JPEG, or WebP.')
  if (file.size > 20 * 1024 * 1024) throw new Error('That image is over 20 MB. Choose a smaller file.')
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const maxSide = 1400
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Your browser could not open the image canvas.')
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return {
    name: file.name,
    imageData: context.getImageData(0, 0, width, height),
    previewUrl: URL.createObjectURL(file),
    width,
    height,
  }
}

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

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [source, setSource] = useState<SourceImage | null>(() => makeDemo('face'))
  const [settings, setSettings] = useState<RenderSettings>(DEFAULT_SETTINGS)
  const [messageTarget, setMessageTarget] = useState<MessageTarget>('off')
  const [dragActive, setDragActive] = useState(false)
  const [sourceError, setSourceError] = useState('')
  const [actionError, setActionError] = useState('')
  const [status, setStatus] = useState('Ready')
  const [previewMode, setPreviewMode] = useState<'art' | 'source'>('art')
  const deferredSettings = useDeferredValue(settings)
  const artwork = useMemo(
    () => source ? renderGlyphs(source.imageData, deferredSettings) : null,
    [source, deferredSettings],
  )
  const messageFit = useMemo(
    () => artwork ? estimateMessageFit(artwork, settings.mode, messageTarget) : null,
    [artwork, settings.mode, messageTarget],
  )

  const update = <K extends keyof RenderSettings>(key: K, value: RenderSettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }))
  }

  const changeMode = (mode: GlyphMode) => {
    setSettings((current) => ({ ...current, ...MODE_DEFAULTS[mode], mode }))
    setMessageTarget('off')
    setStatus(`${MODES.find((item) => item.id === mode)?.label} renderer selected`)
  }

  const loadFile = async (file?: File) => {
    if (!file) return
    setSourceError('')
    setStatus('Opening image…')
    try {
      const next = await decodeFile(file)
      if (source?.previewUrl.startsWith('blob:')) URL.revokeObjectURL(source.previewUrl)
      setSource(next)
      setPreviewMode('art')
      setStatus('Image rendered locally')
    } catch (error) {
      setSourceError(error instanceof Error ? error.message : 'Could not open that image.')
      setStatus('Image failed to open')
    }
  }

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const file = Array.from(event.clipboardData.items)
      .find((item) => item.type.startsWith('image/'))
      ?.getAsFile()
    if (file) {
      event.preventDefault()
      void loadFile(file)
    }
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragActive(false)
    void loadFile(event.dataTransfer.files[0])
  }

  const applyMessageTarget = (target: MessageTarget) => {
    setMessageTarget(target)
    const columns = columnsForMessageTarget(settings.mode, target, settings.customRamp)
    if (columns) update('columns', columns)
    setStatus(target === 'off' ? 'Flexible screen target' : `${MESSAGE_TARGETS[target].label} safe width applied`)
  }

  const withArtwork = async (action: (currentArtwork: GlyphArtwork) => void | Promise<void>, success: string) => {
    if (!artwork) return
    setActionError('')
    try {
      await action(artwork)
      setStatus(success)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'That export did not work.')
      setStatus('Export failed')
    }
  }

  const outputText = artwork
    ? messageTarget === 'off' ? artwork.text : toMessageSafeText(artwork.text, settings.mode)
    : ''

  return (
    <div className="min-h-dvh bg-[#0c0d0d] text-zinc-100" onPaste={handlePaste}>
      <header className="border-b border-zinc-800 bg-[#0c0d0d]">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center border border-amber-400 bg-amber-400 text-zinc-950">
              <PanelTop aria-hidden="true" className="size-4" />
            </div>
            <div>
              <p className="text-sm font-bold">GlyphLab</p>
              <p className="font-mono text-[10px] text-zinc-500">IMAGE → CHARACTER SIGNAL</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-400" role="status" aria-live="polite">
            <span className="size-1.5 rounded-full bg-amber-400" />
            {status}
            <span className="hidden text-zinc-700 sm:inline">/</span>
            <span className="hidden text-zinc-500 sm:inline">Private by design</span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1800px] grid-cols-1 xl:grid-cols-[270px_minmax(0,1fr)_320px]">
        <aside className="border-b border-zinc-800 p-4 sm:p-6 xl:border-b-0 xl:border-r">
          <SectionTitle icon={ImageIcon}>Source</SectionTitle>
          <div
            className={cn(
              'mt-3 border border-dashed p-3 outline-none focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/30',
              dragActive ? 'border-amber-400 bg-amber-400/5' : 'border-zinc-700 bg-zinc-900/50',
            )}
            onDragEnter={(event) => { event.preventDefault(); setDragActive(true) }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
          >
            {source ? (
              <div className="flex items-center gap-3 xl:block">
                <img className="size-16 shrink-0 object-cover grayscale xl:h-32 xl:w-full" src={source.previewUrl} alt="Current source preview" />
                <div className="min-w-0 xl:mt-3">
                  <p className="truncate text-xs font-semibold">{source.name}</p>
                  <p className="mt-1 font-mono text-[10px] tabular-nums text-zinc-500">{source.width} × {source.height} px</p>
                  <button
                    className="mt-2 text-xs font-semibold text-amber-400 underline decoration-zinc-700 underline-offset-4 hover:decoration-amber-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Replace image
                  </button>
                </div>
              </div>
            ) : (
              <button className="w-full py-5 text-center" type="button" onClick={() => fileInputRef.current?.click()}>
                <Upload aria-hidden="true" className="mx-auto size-5 text-amber-400" />
                <span className="mt-3 block text-sm font-semibold">Drop or choose an image</span>
                <span className="mt-1 block text-xs text-zinc-500">PNG, JPEG, WebP · 20 MB max</span>
              </button>
            )}
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(event: ChangeEvent<HTMLInputElement>) => void loadFile(event.target.files?.[0])}
              aria-label="Choose source image"
            />
          </div>
          <p className="mt-2 text-[11px] text-zinc-600">Drop, browse, or paste an image anywhere.</p>
          {sourceError && (
            <p className="mt-2 flex gap-2 text-pretty text-xs text-red-400" role="alert">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              {sourceError}
            </p>
          )}

          <div className="mt-7">
            <SectionTitle icon={Braces}>Render language</SectionTitle>
            <div className="mt-3 grid grid-cols-2 gap-2 xl:grid-cols-1" role="radiogroup" aria-label="Render language">
              {MODES.map((mode) => {
                const Icon = mode.icon
                const selected = settings.mode === mode.id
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
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold">{mode.label}</span>
                      <span className={cn('hidden truncate text-[10px] xl:block', selected ? 'text-zinc-800' : 'text-zinc-500')}>{mode.short}</span>
                    </span>
                    {selected && <Check aria-hidden="true" className="ml-auto hidden size-3.5 xl:block" />}
                  </label>
                )
              })}
            </div>
          </div>

          <div className="mt-7 hidden xl:block">
            <p className="text-xs font-semibold text-zinc-400">No image handy?</p>
            <div className="mt-2 flex gap-2">
              {(['face', 'landscape', 'orb'] as const).map((demo) => (
                <button
                  key={demo}
                  type="button"
                  className="border border-zinc-800 px-2 py-1.5 text-[10px] capitalize text-zinc-500 hover:border-zinc-600 hover:text-zinc-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                  onClick={() => { setSource(makeDemo(demo)); setStatus(`${demo} study loaded`) }}
                >
                  {demo}
                </button>
              ))}
            </div>
          </div>
        </aside>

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

        <aside className="border-zinc-800 bg-[#0c0d0d] p-4 sm:p-6 xl:border-l">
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

          <div className="mt-8 border-t border-zinc-800 pt-6">
            <SectionTitle icon={Share2}>Export</SectionTitle>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                className="flex items-center justify-center gap-2 bg-amber-400 px-3 py-2.5 text-xs font-bold text-zinc-950 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                type="button"
                disabled={!artwork}
                onClick={() => void withArtwork(async () => navigator.clipboard.writeText(outputText), 'Text copied')}
              >
                <Copy aria-hidden="true" className="size-3.5" /> Copy text
              </button>
              <button
                className="flex items-center justify-center gap-2 border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs font-bold text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                type="button"
                disabled={!artwork}
                onClick={() => void withArtwork((current) => copyPng(current, settings.background), 'Image copied')}
              >
                <Clipboard aria-hidden="true" className="size-3.5" /> Copy image
              </button>
              <button className="flex items-center justify-center gap-2 border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" type="button" disabled={!artwork} onClick={() => void withArtwork((current) => downloadPng(current, settings.background), 'PNG downloaded')}>
                <Download aria-hidden="true" className="size-3" /> PNG
              </button>
              <button className="flex items-center justify-center gap-2 border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" type="button" disabled={!artwork} onClick={() => void withArtwork(() => downloadText(outputText, 'glyphlab-art.txt'), 'TXT downloaded')}>
                <Download aria-hidden="true" className="size-3" /> TXT
              </button>
              <button className="flex items-center justify-center gap-2 border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" type="button" disabled={!artwork} onClick={() => void withArtwork((current) => downloadSvg(current, settings.background), 'SVG downloaded')}>
                <Download aria-hidden="true" className="size-3" /> SVG
              </button>
              <button className="flex items-center justify-center gap-2 border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" type="button" disabled={!artwork} onClick={() => void withArtwork((current) => downloadAnsi(current), 'ANSI downloaded')}>
                <Download aria-hidden="true" className="size-3" /> ANSI
              </button>
            </div>
            {actionError && (
              <p className="mt-3 flex gap-2 text-pretty text-xs text-red-400" role="alert">
                <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                {actionError}
              </p>
            )}
          </div>
        </aside>
      </main>
    </div>
  )
}
