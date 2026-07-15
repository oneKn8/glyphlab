import {
  useDeferredValue,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type ReactNode,
} from 'react'
import {
  DEFAULT_SETTINGS,
  renderGlyphs,
  type GlyphArtwork,
  type GlyphMode,
  type RenderSettings,
} from '../lib/glyph-engine'
import {
  columnsForMessageTarget,
  estimateMessageFit,
  MESSAGE_TARGETS,
  toMessageSafeText,
  type MessageTarget,
} from '../lib/message-safe'
import { MODE_DEFAULTS } from '../lib/mode-defaults'
import { decodeFile, makeDemo } from '../lib/sources/still'
import { decodeAnimatedImage, isAnimatedIngestSupported } from '../lib/sources/animated'
import { DEFAULT_VIDEO_FPS, extractVideoFrames } from '../lib/sources/video'
import { rasterizeBanner } from '../lib/sources/banner'
import { CameraManager, isCameraSupported, LIVE_COLUMN_CAP } from '../lib/sources/camera'
import {
  clampFrameIndex,
  frameIndexAt,
  frameStartTime,
  stepFrame,
  totalDuration,
} from '../lib/animation'
import { createHistory, type History } from '../lib/history'
import { computeFidelity } from '../lib/fidelity'
import {
  applyStylePatch,
  deletePreset,
  loadPreset,
  loadSession,
  recallModeSettings,
  rememberModeSettings,
  savePreset,
  saveSession,
  type StylePreset,
} from '../lib/presets'
import { decodeSettings, encodeSettings } from '../lib/url-codec'
import {
  createInitialState,
  MODES,
  StoreContext,
  storeReducer,
  type DemoKind,
  type PreviewMode,
  type SourceSlot,
  type StoreValue,
} from './store'

const ANIMATED_MIME = new Set(['image/gif', 'image/webp', 'image/apng'])

function parseShareHash(hash: string): string | null {
  if (!hash || hash.length < 2) return null
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  const value = raw.startsWith('s=') ? raw.slice(2) : raw
  return value.length ? value : null
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(storeReducer, undefined, createInitialState)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const historyRef = useRef<History<RenderSettings> | null>(null)
  if (!historyRef.current) historyRef.current = createHistory(DEFAULT_SETTINGS)

  const cameraRef = useRef<CameraManager | null>(null)
  const cameraFrameRef = useRef<ImageData | null>(null)
  const liveDimsRef = useRef({ w: 0, h: 0 })
  const lastSnapshotAt = useRef(0)
  const [liveSnapshot, setLiveSnapshot] = useState<ImageData | null>(null)
  const [liveGalleryImage, setLiveGalleryImage] = useState<ImageData | null>(null)
  const [presetsVersion, setPresetsVersion] = useState(0)
  const [seekNonce, setSeekNonce] = useState(0)

  const frameIndexRef = useRef(state.frameIndex)
  frameIndexRef.current = state.frameIndex

  // --- initial settings resolution (session, then share hash override) ------
  useEffect(() => {
    let resolved = DEFAULT_SETTINGS
    const session = loadSession()
    if (session) resolved = session
    let note = ''
    const encoded = parseShareHash(window.location.hash)
    if (encoded) {
      const decoded = decodeSettings(encoded)
      if (decoded) {
        resolved = decoded
        note = 'Shared settings applied'
      } else {
        note = 'Ignored an invalid share link'
      }
    }
    historyRef.current = createHistory(resolved)
    dispatch({ type: 'commitSettings', settings: resolved, canUndo: false, canRedo: false, status: note || 'Ready' })
    dispatch({ type: 'setSource', source: { kind: 'still', ...makeDemo('face') }, status: note || 'Face study loaded', fps: 0 })
  }, [])

  // Stop camera tracks on unmount and revoke any live object URL.
  useEffect(() => () => { cameraRef.current?.stop() }, [])

  const deferredSettings = useDeferredValue(state.settings)
  const frameCount = state.source?.kind === 'animation' ? state.source.frames.length : 1

  // Per-frame render cache, invalidated whenever the source or settings change.
  // The dependency array IS the invalidation key here, hence the eslint override.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const frameCache = useMemo(() => new Map<number, GlyphArtwork>(), [state.source, deferredSettings])

  const artwork = useMemo<GlyphArtwork | null>(() => {
    const source = state.source
    if (!source) return null
    if (source.kind === 'still') return renderGlyphs(source.imageData, deferredSettings)
    if (source.kind === 'animation') {
      const index = clampFrameIndex(state.frameIndex, source.frames.length)
      if (index < 0) return null
      const cached = frameCache.get(index)
      if (cached) return cached
      const art = renderGlyphs(source.frames[index], deferredSettings)
      frameCache.set(index, art)
      return art
    }
    return liveSnapshot ? renderGlyphs(liveSnapshot, deferredSettings) : null
  }, [state.source, state.frameIndex, deferredSettings, frameCache, liveSnapshot])

  const fidelitySource: ImageData | null = state.source?.kind === 'still'
    ? state.source.imageData
    : state.source?.kind === 'animation'
      ? state.source.frames[clampFrameIndex(state.frameIndex, frameCount)] ?? null
      : liveSnapshot

  const fidelity = useMemo(
    () => (artwork && fidelitySource ? computeFidelity(artwork, fidelitySource, deferredSettings) : null),
    [artwork, fidelitySource, deferredSettings],
  )

  const galleryImage = useMemo<ImageData | null>(() => {
    const source = state.source
    if (!source) return null
    if (source.kind === 'still') return source.imageData
    if (source.kind === 'animation') return source.frames[0] ?? null
    return liveGalleryImage
  }, [state.source, liveGalleryImage])

  const messageFit = useMemo(
    () => (artwork ? estimateMessageFit(artwork, state.settings.mode, state.messageTarget) : null),
    [artwork, state.settings.mode, state.messageTarget],
  )

  const outputText = artwork
    ? state.messageTarget === 'off' ? artwork.text : toMessageSafeText(artwork.text, state.settings.mode)
    : ''

  // --- playback clock (animation) -------------------------------------------
  useEffect(() => {
    if (!state.playing || state.source?.kind !== 'animation') return
    const durations = state.source.durations
    const total = totalDuration(durations)
    const startFrame = clampFrameIndex(frameIndexRef.current, durations.length)
    const t0 = performance.now() - frameStartTime(startFrame, durations)
    let raf = 0
    let last = startFrame
    const tick = () => {
      const elapsed = performance.now() - t0
      if (!state.loop && total > 0 && elapsed >= total) {
        dispatch({ type: 'setFrameIndex', index: durations.length - 1 })
        dispatch({ type: 'setPlaying', value: false })
        return
      }
      const index = frameIndexAt(elapsed, durations, state.loop)
      if (index !== last) {
        last = index
        dispatch({ type: 'setFrameIndex', index })
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [state.playing, state.source, state.loop, seekNonce])

  // --- helpers --------------------------------------------------------------
  const liveCap = (next: RenderSettings): RenderSettings =>
    state.source?.kind === 'live' && next.columns > LIVE_COLUMN_CAP
      ? { ...next, columns: LIVE_COLUMN_CAP }
      : next

  const commit = (next: RenderSettings, coalesceKey: string | null, status?: string) => {
    const clamped = liveCap(next)
    const history = historyRef.current!
    history.push(clamped, coalesceKey)
    saveSession(clamped)
    dispatch({ type: 'commitSettings', settings: clamped, canUndo: history.canUndo(), canRedo: history.canRedo(), status })
  }

  const releasePreview = () => {
    const source = state.source
    if (source && (source.kind === 'still' || source.kind === 'animation') && source.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(source.previewUrl)
    }
  }

  const stopCameraTracks = () => {
    if (cameraRef.current) {
      cameraRef.current.stop()
      cameraRef.current = null
    }
    cameraFrameRef.current = null
    liveDimsRef.current = { w: 0, h: 0 }
    lastSnapshotAt.current = 0
    setLiveSnapshot(null)
    setLiveGalleryImage(null)
  }

  const setSource = (source: SourceSlot, status: string, fps = 0) => {
    releasePreview()
    stopCameraTracks()
    dispatch({ type: 'setSource', source, status, fps })
  }

  // --- settings mutations ---------------------------------------------------
  const update = <K extends keyof RenderSettings>(key: K, value: RenderSettings[K]) => {
    commit({ ...state.settings, [key]: value }, String(key))
  }

  const patchSettings = (patch: Partial<RenderSettings>, status: string) => {
    dispatch({ type: 'setMessageTarget', target: 'off' })
    commit({ ...state.settings, ...patch }, null, status)
  }

  const changeMode = (mode: GlyphMode) => {
    if (mode === state.settings.mode) return
    rememberModeSettings(state.settings.mode, state.settings)
    const recalled = recallModeSettings(mode)
    const next = recalled ? { ...recalled, mode } : { ...state.settings, ...MODE_DEFAULTS[mode], mode }
    const label = MODES.find((item) => item.id === mode)?.label ?? mode
    dispatch({ type: 'setMessageTarget', target: 'off' })
    commit(next, null, `${label} renderer selected`)
  }

  const applyMessageTarget = (target: MessageTarget) => {
    dispatch({ type: 'setMessageTarget', target })
    const columns = columnsForMessageTarget(state.settings.mode, target, state.settings.customRamp)
    const status = target === 'off' ? 'Flexible screen target' : `${MESSAGE_TARGETS[target].label} safe width applied`
    if (columns && columns !== state.settings.columns) {
      commit({ ...state.settings, columns }, null, status)
    } else {
      dispatch({ type: 'setStatus', message: status })
    }
  }

  const setDragActive = (value: boolean) => dispatch({ type: 'setDragActive', value })
  const setPreviewMode = (mode: PreviewMode) => dispatch({ type: 'setPreviewMode', mode })

  // --- history --------------------------------------------------------------
  const undo = () => {
    const history = historyRef.current!
    const previous = history.undo()
    if (!previous) return
    saveSession(previous)
    dispatch({ type: 'commitSettings', settings: previous, canUndo: history.canUndo(), canRedo: history.canRedo(), status: 'Undo' })
  }

  const redo = () => {
    const history = historyRef.current!
    const next = history.redo()
    if (!next) return
    saveSession(next)
    dispatch({ type: 'commitSettings', settings: next, canUndo: history.canUndo(), canRedo: history.canRedo(), status: 'Redo' })
  }

  // --- sources --------------------------------------------------------------
  const loadFile = async (file?: File) => {
    if (!file) return
    dispatch({ type: 'setSourceError', message: '' })
    dispatch({ type: 'setStatus', message: 'Opening image locally' })
    try {
      if (ANIMATED_MIME.has(file.type) && isAnimatedIngestSupported()) {
        try {
          const animation = await decodeAnimatedImage(file)
          if (animation.sourceFrames.length > 1) {
            const first = animation.sourceFrames[0]
            setSource(
              {
                kind: 'animation',
                name: file.name,
                frames: animation.sourceFrames,
                durations: animation.durations,
                previewUrl: URL.createObjectURL(file),
                width: first.width,
                height: first.height,
              },
              `Animation loaded: ${animation.sourceFrames.length} frames`,
            )
            return
          }
        } catch {
          // Fall through to the single-frame still path with an honest note.
        }
      }
      const still = await decodeFile(file)
      const animatedButUnsupported = ANIMATED_MIME.has(file.type) && !isAnimatedIngestSupported()
      setSource(
        { kind: 'still', ...still },
        animatedButUnsupported
          ? 'This browser cannot decode animation. Loaded the first frame.'
          : 'Image rendered locally',
      )
    } catch (error) {
      dispatch({ type: 'setSourceError', message: error instanceof Error ? error.message : 'Could not open that image.' })
    }
  }

  const loadVideo = async (file?: File) => {
    if (!file) return
    dispatch({ type: 'setSourceError', message: '' })
    dispatch({ type: 'setBusy', label: 'video' })
    dispatch({ type: 'setStatus', message: 'Reading video locally' })
    try {
      const animation = await extractVideoFrames(file, {
        fps: DEFAULT_VIDEO_FPS,
        onProgress: (completed, total) => dispatch({ type: 'setStatus', message: `Reading video frame ${completed} of ${total}` }),
      })
      if (animation.sourceFrames.length === 0) throw new Error('That video produced no usable frames.')
      const first = animation.sourceFrames[0]
      setSource(
        {
          kind: 'animation',
          name: file.name,
          frames: animation.sourceFrames,
          durations: animation.durations,
          previewUrl: '',
          width: first.width,
          height: first.height,
        },
        `Video ingested: ${animation.sourceFrames.length} frames at ${DEFAULT_VIDEO_FPS} fps`,
        DEFAULT_VIDEO_FPS,
      )
    } catch (error) {
      dispatch({ type: 'setSourceError', message: error instanceof Error ? error.message : 'That video could not be read.' })
    } finally {
      dispatch({ type: 'setBusy', label: '' })
    }
  }

  const loadBanner = (text: string) => {
    dispatch({ type: 'setSourceError', message: '' })
    try {
      const imageData = rasterizeBanner({ text, foreground: state.settings.foreground, background: state.settings.background })
      setSource(
        { kind: 'still', name: 'banner.txt', imageData, previewUrl: '', width: imageData.width, height: imageData.height },
        'Banner rendered',
      )
    } catch (error) {
      dispatch({ type: 'setSourceError', message: error instanceof Error ? error.message : 'Could not render that banner.' })
    }
  }

  const loadDemo = (kind: DemoKind) => {
    setSource({ kind: 'still', ...makeDemo(kind) }, `${kind} study loaded`)
  }

  const updateLiveSnapshot = (frame: ImageData) => {
    cameraFrameRef.current = frame
    const now = performance.now()
    if (now - lastSnapshotAt.current >= 200) {
      lastSnapshotAt.current = now
      setLiveSnapshot(frame)
      setLiveGalleryImage((current) => current ?? frame)
    }
  }

  const startCamera = async () => {
    if (state.source?.kind === 'live' && state.cameraState === 'active') return
    if (!isCameraSupported()) {
      dispatch({ type: 'setCameraState', state: 'unavailable' })
      dispatch({ type: 'setSourceError', message: 'No camera is available on this device.' })
      return
    }
    releasePreview()
    stopCameraTracks()
    dispatch({ type: 'setSourceError', message: '' })
    if (state.settings.columns > LIVE_COLUMN_CAP) commit({ ...state.settings, columns: LIVE_COLUMN_CAP }, null)
    const manager = new CameraManager({
      onStateChange: (cameraState) => {
        dispatch({ type: 'setCameraState', state: cameraState })
        if (cameraState === 'active') {
          dispatch({ type: 'setSource', source: { kind: 'live', name: 'Live camera', width: 0, height: 0 }, status: 'Live camera active. Frames stay on this device.', fps: 0 })
        }
      },
      onFrame: (frame) => {
        // Compare against a ref, not the stale closed-over state, so a change of
        // dimensions dispatches once instead of re-rendering on every frame.
        if (liveDimsRef.current.w !== frame.width || liveDimsRef.current.h !== frame.height) {
          liveDimsRef.current = { w: frame.width, h: frame.height }
          dispatch({ type: 'setLiveDimensions', width: frame.width, height: frame.height })
        }
        updateLiveSnapshot(frame)
      },
      onError: (message) => dispatch({ type: 'setSourceError', message }),
    })
    cameraRef.current = manager
    await manager.start()
  }

  const stopCamera = () => {
    stopCameraTracks()
    dispatch({ type: 'setCameraState', state: 'idle' })
    dispatch({ type: 'setSource', source: { kind: 'still', ...makeDemo('face') }, status: 'Camera stopped. Frames were never uploaded.', fps: 0 })
  }

  // --- transport ------------------------------------------------------------
  // seekTo updates frameIndexRef eagerly so rapid synchronous seeks/steps (double
  // clicks, key repeats) accumulate instead of all reading one stale index.
  const seekTo = (index: number) => {
    const clamped = clampFrameIndex(index, frameCount)
    const next = clamped < 0 ? 0 : clamped
    frameIndexRef.current = next
    dispatch({ type: 'setFrameIndex', index: next })
    setSeekNonce((value) => value + 1)
  }

  const setFrameIndex = (index: number) => seekTo(index)

  const togglePlay = () => {
    if (state.source?.kind !== 'animation') return
    if (!state.playing && !state.loop && frameIndexRef.current >= frameCount - 1) {
      frameIndexRef.current = 0
      dispatch({ type: 'setFrameIndex', index: 0 })
    }
    dispatch({ type: 'setPlaying', value: !state.playing })
  }

  const setLoop = (value: boolean) => dispatch({ type: 'setLoop', value })

  const step = (delta: number) => {
    if (state.source?.kind !== 'animation') return
    dispatch({ type: 'setPlaying', value: false })
    seekTo(stepFrame(frameIndexRef.current, delta, frameCount, state.loop))
  }

  // --- studio ---------------------------------------------------------------
  const applyStyle = (style: StylePreset) => {
    dispatch({ type: 'setMessageTarget', target: 'off' })
    commit(applyStylePatch(state.settings, style.patch), null, `${style.name} applied`)
  }

  const savePresetAs = (name: string): boolean => {
    const ok = savePreset(name, state.settings)
    setPresetsVersion((value) => value + 1)
    if (ok) {
      dispatch({ type: 'setActionError', message: '' })
      dispatch({ type: 'setStatus', message: `Preset "${name.trim()}" saved` })
    } else {
      dispatch({ type: 'setActionError', message: 'Could not save the preset. Local storage may be full or disabled.' })
      dispatch({ type: 'setStatus', message: 'Preset not saved' })
    }
    return ok
  }

  const applyPreset = (name: string) => {
    const loaded = loadPreset(name)
    if (!loaded) {
      dispatch({ type: 'setStatus', message: 'That preset is no longer available' })
      return
    }
    dispatch({ type: 'setMessageTarget', target: 'off' })
    commit(loaded, null, `Preset "${name}" applied`)
  }

  const removePreset = (name: string) => {
    deletePreset(name)
    setPresetsVersion((value) => value + 1)
    dispatch({ type: 'setStatus', message: `Preset "${name}" deleted` })
  }

  const copyShareLink = async () => {
    dispatch({ type: 'setActionError', message: '' })
    const hash = `#s=${encodeSettings(state.settings)}`
    const url = `${window.location.pathname}${window.location.search}${hash}`
    window.history.replaceState(null, '', url)
    try {
      await navigator.clipboard.writeText(window.location.href)
      dispatch({ type: 'setStatus', message: 'Share link copied. It carries settings only, never your image.' })
    } catch {
      dispatch({ type: 'setActionError', message: 'Could not copy the link, but it is now in your address bar.' })
      dispatch({ type: 'setStatus', message: 'Share link ready in the address bar' })
    }
  }

  // --- exports --------------------------------------------------------------
  const withArtwork = async (action: (current: GlyphArtwork) => void | Promise<void>, success: string) => {
    if (!artwork) return
    dispatch({ type: 'setActionError', message: '' })
    try {
      await action(artwork)
      dispatch({ type: 'setStatus', message: success })
    } catch (error) {
      dispatch({ type: 'setActionError', message: error instanceof Error ? error.message : 'That export did not work.' })
      dispatch({ type: 'setStatus', message: 'Export failed' })
    }
  }

  const renderAllFrames = async () => {
    const source = state.source
    if (source?.kind !== 'animation') return null
    const settings = state.settings
    const frames: GlyphArtwork[] = []
    dispatch({ type: 'setBusy', label: 'render' })
    try {
      for (let index = 0; index < source.frames.length; index += 1) {
        const cached = frameCache.get(index)
        frames.push(cached ?? renderGlyphs(source.frames[index], settings))
        if (index % 8 === 0) {
          dispatch({ type: 'setStatus', message: `Rendering frame ${index + 1} of ${source.frames.length}` })
          await new Promise((resolve) => setTimeout(resolve))
        }
      }
      return { frames, durations: source.durations }
    } finally {
      dispatch({ type: 'setBusy', label: '' })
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
    const file = event.dataTransfer.files[0]
    if (!file) return
    if (file.type.startsWith('video/')) void loadVideo(file)
    else void loadFile(file)
  }

  // --- keyboard shortcuts ---------------------------------------------------
  const shortcutsRef = useRef({ changeMode, undo, redo, togglePlay, transportVisible: state.source?.kind === 'animation' })
  shortcutsRef.current = { changeMode, undo, redo, togglePlay, transportVisible: state.source?.kind === 'animation' }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const tag = target?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable === true
      const mod = event.metaKey || event.ctrlKey
      const handlers = shortcutsRef.current
      if (mod && (event.key === 'z' || event.key === 'Z')) {
        event.preventDefault()
        if (event.shiftKey) handlers.redo()
        else handlers.undo()
        return
      }
      if (mod && (event.key === 'y' || event.key === 'Y')) {
        event.preventDefault()
        handlers.redo()
        return
      }
      if (typing || mod) return
      if (event.key >= '1' && event.key <= '8') {
        const mode = MODES[Number(event.key) - 1]
        if (mode) handlers.changeMode(mode.id)
        return
      }
      if (event.key === ' ' && handlers.transportVisible && tag !== 'BUTTON' && tag !== 'A') {
        event.preventDefault()
        handlers.togglePlay()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const value: StoreValue = {
    state,
    fileInputRef,
    artwork,
    fidelity,
    messageFit,
    outputText,
    galleryImage,
    cameraFrameRef,
    frameCount,
    update,
    patchSettings,
    changeMode,
    applyMessageTarget,
    setDragActive,
    setPreviewMode,
    loadFile,
    loadVideo,
    loadBanner,
    loadDemo,
    startCamera,
    stopCamera,
    setFrameIndex,
    togglePlay,
    setLoop,
    step,
    undo,
    redo,
    applyStyle,
    savePresetAs,
    applyPreset,
    removePreset,
    presetsVersion,
    copyShareLink,
    withArtwork,
    renderAllFrames,
    handlePaste,
    handleDrop,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
