import { useRef, useState, type ChangeEvent } from 'react'
import { Camera, CameraOff, CircleAlert, Film, Image as ImageIcon, Radio, Type, Upload } from 'lucide-react'
import { cn } from '../lib/cn'
import { useStore } from '../state/store'
import { SectionTitle } from './SectionTitle'
import { ModePicker } from './ModePicker'

function SourceSummary() {
  const { state } = useStore()
  const source = state.source
  if (!source) return null
  if (source.kind === 'live') {
    return (
      <p className="mt-1 font-mono text-[10px] tabular-nums text-zinc-500">
        Live · {source.width || '—'} x {source.height || '—'} px
      </p>
    )
  }
  if (source.kind === 'animation') {
    return (
      <p className="mt-1 font-mono text-[10px] tabular-nums text-zinc-500">
        {source.frames.length} frames · {source.width} x {source.height} px
      </p>
    )
  }
  return <p className="mt-1 font-mono text-[10px] tabular-nums text-zinc-500">{source.width} x {source.height} px</p>
}

function SourceThumb() {
  const { state } = useStore()
  const source = state.source
  const previewUrl = source && (source.kind === 'still' || source.kind === 'animation') ? source.previewUrl : ''
  if (previewUrl) {
    return <img className="size-16 shrink-0 border border-zinc-800 object-cover grayscale xl:h-32 xl:w-full" src={previewUrl} alt="Current source preview" />
  }
  const Icon = source?.kind === 'live' ? Radio : source?.kind === 'animation' ? Film : Type
  return (
    <div className="grid size-16 shrink-0 place-items-center border border-zinc-800 bg-zinc-900 text-zinc-600 xl:h-32 xl:w-full">
      <Icon aria-hidden="true" className="size-6" />
    </div>
  )
}

export function SourcePanel() {
  const { state, fileInputRef, loadFile, loadVideo, loadBanner, loadDemo, startCamera, stopCamera, setDragActive, handleDrop } = useStore()
  const { source, dragActive, sourceError, cameraState, busy } = state
  const videoInputRef = useRef<HTMLInputElement>(null)
  const [bannerText, setBannerText] = useState('')

  const cameraActive = source?.kind === 'live' && cameraState === 'active'

  return (
    <aside className="pane-scroll relative border-b border-zinc-800 p-4 sm:p-6 xl:h-full xl:overflow-y-auto xl:border-b-0 xl:border-r">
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
            <SourceThumb />
            <div className="min-w-0 xl:mt-3">
              <p className="truncate text-xs font-semibold">{source.name}</p>
              <SourceSummary />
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
            <span className="mt-1 block text-xs text-zinc-500">PNG, JPEG, WebP, GIF · 20 MB max</span>
          </button>
        )}
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/apng"
          onChange={(event: ChangeEvent<HTMLInputElement>) => void loadFile(event.target.files?.[0])}
          aria-label="Choose source image or animation"
        />
      </div>
      <p className="mt-2 text-[11px] text-zinc-600">Drop, browse, or paste. Animated GIF and WebP play in the timeline.</p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          className="flex flex-col items-center gap-1 border border-zinc-800 px-2 py-2 text-[10px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          onClick={() => videoInputRef.current?.click()}
        >
          <Film aria-hidden="true" className="size-4" /> Video
        </button>
        <button
          type="button"
          className={cn(
            'flex flex-col items-center gap-1 border px-2 py-2 text-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400',
            cameraActive ? 'border-amber-400 bg-amber-400/10 text-amber-300' : 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
          )}
          onClick={() => (cameraActive ? stopCamera() : void startCamera())}
          disabled={cameraState === 'requesting'}
        >
          {cameraActive ? <CameraOff aria-hidden="true" className="size-4" /> : <Camera aria-hidden="true" className="size-4" />}
          {cameraActive ? 'Stop' : cameraState === 'requesting' ? '…' : 'Camera'}
        </button>
        <a
          href="#banner-text"
          className="flex flex-col items-center gap-1 border border-zinc-800 px-2 py-2 text-[10px] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          onClick={(event) => { event.preventDefault(); document.getElementById('banner-text')?.focus() }}
        >
          <Type aria-hidden="true" className="size-4" /> Banner
        </a>
      </div>
      <input
        ref={videoInputRef}
        className="sr-only"
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/*"
        onChange={(event: ChangeEvent<HTMLInputElement>) => void loadVideo(event.target.files?.[0])}
        aria-label="Choose source video"
      />

      {cameraState === 'denied' && (
        <p className="mt-2 flex gap-2 text-pretty text-[11px] text-amber-300" role="alert">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          Camera access was blocked. Allow it in your browser, then start again.
        </p>
      )}
      {cameraState === 'unavailable' && (
        <p className="mt-2 flex gap-2 text-pretty text-[11px] text-zinc-500" role="alert">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          No camera is available on this device.
        </p>
      )}
      {cameraActive && (
        <p className="mt-2 text-[11px] text-emerald-400">Live frames are sampled on-device and never uploaded.</p>
      )}

      <div className="mt-4">
        <label htmlFor="banner-text" className="text-xs font-medium text-zinc-300">Banner text</label>
        <textarea
          id="banner-text"
          className="mt-2 h-16 w-full resize-none border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-xs text-zinc-100 outline-none focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/30"
          placeholder="Type a word, use Enter for lines"
          value={bannerText}
          spellCheck="false"
          onChange={(event) => setBannerText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              if (bannerText.trim()) loadBanner(bannerText)
            }
          }}
        />
        <button
          type="button"
          className="mt-2 w-full border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-100 hover:border-zinc-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          disabled={!bannerText.trim()}
          onClick={() => loadBanner(bannerText)}
        >
          Render banner
        </button>
      </div>

      {busy === 'video' && <p className="mt-2 text-[11px] text-amber-300">{state.status}</p>}

      {sourceError && cameraState !== 'denied' && cameraState !== 'unavailable' && (
        <p className="mt-2 flex gap-2 text-pretty text-xs text-red-400" role="alert">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {sourceError}
        </p>
      )}

      <ModePicker />

      <div className="mt-7">
        <p className="text-xs font-semibold text-zinc-400">No image handy?</p>
        <div className="mt-2 flex gap-2">
          {(['face', 'landscape', 'orb'] as const).map((demo) => (
            <button
              key={demo}
              type="button"
              className="border border-zinc-800 px-2 py-1.5 text-[10px] capitalize text-zinc-500 hover:border-zinc-600 hover:text-zinc-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              onClick={() => loadDemo(demo)}
            >
              {demo}
            </button>
          ))}
        </div>
      </div>
    </aside>
  )
}
