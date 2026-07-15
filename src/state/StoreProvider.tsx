import {
  useCallback,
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
import { CameraManager, isCameraSupported } from '../lib/sources/camera'
import {
  clampFrameIndex,
  frameIndexAt,
  frameStartTime,
  stepFrame,
  totalDuration,
} from '../lib/animation'
import { createHistory, type History } from '../lib/history'
import { computeFidelity, type FidelityResult } from '../lib/fidelity'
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
import { maxColumnsForMode, sanitizeSettings } from '../lib/settings-guard'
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
    // Single validation boundary: no matter which source produced these settings,
    // they are clamped/whitelisted before they can reach a renderer.
    const safe = sanitizeSettings(resolved)
    historyRef.current = createHistory(safe)
    dispatch({ type: 'commitSettings', settings: safe, canUndo: false, canRedo: false, status: note || 'Ready' })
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

  // Single source-frame selector: the pixel data for the frame currently on
  // screen (still image, current animation frame, or latest live snapshot). Both
  // the artwork render and the fidelity measurement read from this one selector
  // so they can never sample two different frames.
  const currentSourceFrame = useMemo<ImageData | null>(() => {
    const source = state.source
    if (!source) return null
    if (source.kind === 'still') return source.imageData
    if (source.kind === 'animation') return source.frames[clampFrameIndex(state.frameIndex, source.frames.length)] ?? null
    return liveSnapshot
  }, [state.source, state.frameIndex, liveSnapshot])

  const artwork = useMemo<GlyphArtwork | null>(() => {
    const source = state.source
    if (!currentSourceFrame) return null
    if (source?.kind === 'animation') {
      const index = clampFrameIndex(state.frameIndex, source.frames.length)
      const cached = frameCache.get(index)
      if (cached) return cached
      const art = renderGlyphs(currentSourceFrame, deferredSettings)
      frameCache.set(index, art)
      return art
    }
    return renderGlyphs(currentSourceFrame, deferredSettings)
  }, [state.source, state.frameIndex, currentSourceFrame, deferredSettings, frameCache])

  // Fidelity is expensive (it resamples the source). During playback the number
  // would flicker unreadably and pin a core, so we freeze the last value while
  // playing and recompute only for the exact frame the user pauses on.
  const fidelityRef = useRef<FidelityResult | null>(null)
  const fidelity = useMemo<FidelityResult | null>(() => {
    if (state.playing) return fidelityRef.current
    if (!artwork || !currentSourceFrame) return null
    return computeFidelity(artwork, currentSourceFrame, deferredSettings)
  }, [state.playing, artwork, currentSourceFrame, deferredSettings])

  useEffect(() => {
    if (!state.playing) fidelityRef.current = fidelity
  }, [fidelity, state.playing])

  const galleryImage = useMemo<ImageData | null>(() => {
    const source = state.source
    if (!source) return null
    if (source.kind === 'still') return source.imageData
    if (source.kind === 'animation') return source.frames[0] ?? null
    return liveGalleryImage
  }, [state.source, liveGalleryImage])

  // messageFit and outputText describe the artwork, which was rendered at the
  // DEFERRED settings. Reading the deferred mode (not the live state mode) keeps
  // them from tearing against the art during a mode switch or an undo/redo.
  const messageFit = useMemo(
    () => (artwork ? estimateMessageFit(artwork, deferredSettings.mode, state.messageTarget) : null),
    [artwork, deferredSettings.mode, state.messageTarget],
  )

  const outputText = artwork
    ? state.messageTarget === 'off' ? artwork.text : toMessageSafeText(artwork.text, deferredSettings.mode)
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
  // Column ceilings are a model invariant, not just a slider limit: clamp on
  // EVERY commit against the current source so no path (share, preset, session,
  // undo/redo) can push emoji past its tile budget or a live feed past its cap.
  const clampForSource = useCallback((next: RenderSettings): RenderSettings => {
    const max = maxColumnsForMode(next.mode, state.source?.kind ?? null)
    return next.columns > max ? { ...next, columns: max } : next
  }, [state.source])

  const commit = useCallback((next: RenderSettings, coalesceKey: string | null, status?: string) => {
    const clamped = clampForSource(next)
    const history = historyRef.current!
    history.push(clamped, coalesceKey)
    saveSession(clamped)
    dispatch({ type: 'commitSettings', settings: clamped, canUndo: history.canUndo(), canRedo: history.canRedo(), status })
  }, [clampForSource])

  const releasePreview = useCallback(() => {
    const source = state.source
    if (source && (source.kind === 'still' || source.kind === 'animation') && source.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(source.previewUrl)
    }
  }, [state.source])

  const stopCameraTracks = useCallback(() => {
    if (cameraRef.current) {
      cameraRef.current.stop()
      cameraRef.current = null
    }
    cameraFrameRef.current = null
    liveDimsRef.current = { w: 0, h: 0 }
    lastSnapshotAt.current = 0
    setLiveSnapshot(null)
    setLiveGalleryImage(null)
  }, [])

  const setSource = useCallback((source: SourceSlot, status: string, fps = 0) => {
    releasePreview()
    stopCameraTracks()
    dispatch({ type: 'setSource', source, status, fps })
  }, [releasePreview, stopCameraTracks])

  const setStatus = useCallback((message: string) => {
    dispatch({ type: 'setStatus', message })
  }, [])

  // --- settings mutations ---------------------------------------------------
  const update = useCallback(<K extends keyof RenderSettings>(key: K, value: RenderSettings[K]) => {
    commit({ ...state.settings, [key]: value }, String(key))
  }, [state.settings, commit])

  const patchSettings = useCallback((patch: Partial<RenderSettings>, status: string) => {
    dispatch({ type: 'setMessageTarget', target: 'off' })
    commit({ ...state.settings, ...patch }, null, status)
  }, [state.settings, commit])

  const changeMode = useCallback((mode: GlyphMode) => {
    if (mode === state.settings.mode) return
    rememberModeSettings(state.settings.mode, state.settings)
    const recalled = recallModeSettings(mode)
    const next = recalled ? { ...recalled, mode } : { ...state.settings, ...MODE_DEFAULTS[mode], mode }
    const label = MODES.find((item) => item.id === mode)?.label ?? mode
    dispatch({ type: 'setMessageTarget', target: 'off' })
    commit(next, null, `${label} renderer selected`)
  }, [state.settings, commit])

  const applyMessageTarget = useCallback((target: MessageTarget) => {
    dispatch({ type: 'setMessageTarget', target })
    const columns = columnsForMessageTarget(state.settings.mode, target, state.settings.customRamp)
    const status = target === 'off' ? 'Flexible screen target' : `${MESSAGE_TARGETS[target].label} safe width applied`
    if (columns && columns !== state.settings.columns) {
      commit({ ...state.settings, columns }, null, status)
    } else {
      dispatch({ type: 'setStatus', message: status })
    }
  }, [state.settings, commit])

  const setDragActive = useCallback((value: boolean) => dispatch({ type: 'setDragActive', value }), [])
  const setPreviewMode = useCallback((mode: PreviewMode) => dispatch({ type: 'setPreviewMode', mode }), [])

  // --- history --------------------------------------------------------------
  // Restored history entries are re-clamped against the CURRENT source (an entry
  // saved at 160 columns for a still must not restore onto a live feed) and reset
  // the message target like every other mode-changing path.
  const undo = useCallback(() => {
    const history = historyRef.current!
    const previous = history.undo()
    if (!previous) return
    const clamped = clampForSource(previous)
    dispatch({ type: 'setMessageTarget', target: 'off' })
    saveSession(clamped)
    dispatch({ type: 'commitSettings', settings: clamped, canUndo: history.canUndo(), canRedo: history.canRedo(), status: 'Undo' })
  }, [clampForSource])

  const redo = useCallback(() => {
    const history = historyRef.current!
    const next = history.redo()
    if (!next) return
    const clamped = clampForSource(next)
    dispatch({ type: 'setMessageTarget', target: 'off' })
    saveSession(clamped)
    dispatch({ type: 'commitSettings', settings: clamped, canUndo: history.canUndo(), canRedo: history.canRedo(), status: 'Redo' })
  }, [clampForSource])

  // --- sources --------------------------------------------------------------
  const loadFile = useCallback(async (file?: File) => {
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
  }, [setSource])

  const loadVideo = useCallback(async (file?: File) => {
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
  }, [setSource])

  const loadBanner = useCallback((text: string) => {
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
  }, [state.settings.foreground, state.settings.background, setSource])

  const loadDemo = useCallback((kind: DemoKind) => {
    setSource({ kind: 'still', ...makeDemo(kind) }, `${kind} study loaded`)
  }, [setSource])

  const updateLiveSnapshot = useCallback((frame: ImageData) => {
    cameraFrameRef.current = frame
    const now = performance.now()
    if (now - lastSnapshotAt.current >= 200) {
      lastSnapshotAt.current = now
      setLiveSnapshot(frame)
      setLiveGalleryImage((current) => current ?? frame)
    }
  }, [])

  const startCamera = useCallback(async () => {
    if (state.source?.kind === 'live' && state.cameraState === 'active') return
    if (!isCameraSupported()) {
      dispatch({ type: 'setCameraState', state: 'unavailable' })
      dispatch({ type: 'setSourceError', message: 'No camera is available on this device.' })
      return
    }
    releasePreview()
    stopCameraTracks()
    dispatch({ type: 'setSourceError', message: '' })
    const liveMax = maxColumnsForMode(state.settings.mode, 'live')
    if (state.settings.columns > liveMax) commit({ ...state.settings, columns: liveMax }, null)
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
  }, [state.source, state.cameraState, state.settings, releasePreview, stopCameraTracks, commit, updateLiveSnapshot])

  const stopCamera = useCallback(() => {
    stopCameraTracks()
    dispatch({ type: 'setCameraState', state: 'idle' })
    dispatch({ type: 'setSource', source: { kind: 'still', ...makeDemo('face') }, status: 'Camera stopped. Frames were never uploaded.', fps: 0 })
  }, [stopCameraTracks])

  // --- transport ------------------------------------------------------------
  // seekTo updates frameIndexRef eagerly so rapid synchronous seeks/steps (double
  // clicks, key repeats) accumulate instead of all reading one stale index.
  const seekTo = useCallback((index: number) => {
    const clamped = clampFrameIndex(index, frameCount)
    const next = clamped < 0 ? 0 : clamped
    frameIndexRef.current = next
    dispatch({ type: 'setFrameIndex', index: next })
    setSeekNonce((value) => value + 1)
  }, [frameCount])

  const togglePlay = useCallback(() => {
    if (state.source?.kind !== 'animation') return
    if (!state.playing && !state.loop && frameIndexRef.current >= frameCount - 1) {
      frameIndexRef.current = 0
      dispatch({ type: 'setFrameIndex', index: 0 })
    }
    dispatch({ type: 'setPlaying', value: !state.playing })
  }, [state.source, state.playing, state.loop, frameCount])

  const setLoop = useCallback((value: boolean) => dispatch({ type: 'setLoop', value }), [])

  const step = useCallback((delta: number) => {
    if (state.source?.kind !== 'animation') return
    dispatch({ type: 'setPlaying', value: false })
    seekTo(stepFrame(frameIndexRef.current, delta, frameCount, state.loop))
  }, [state.source, frameCount, state.loop, seekTo])

  // --- studio ---------------------------------------------------------------
  const applyStyle = useCallback((style: StylePreset) => {
    dispatch({ type: 'setMessageTarget', target: 'off' })
    commit(applyStylePatch(state.settings, style.patch), null, `${style.name} applied`)
  }, [state.settings, commit])

  const savePresetAs = useCallback((name: string): boolean => {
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
  }, [state.settings])

  const applyPreset = useCallback((name: string) => {
    const loaded = loadPreset(name)
    if (!loaded) {
      dispatch({ type: 'setStatus', message: 'That preset is no longer available' })
      return
    }
    dispatch({ type: 'setMessageTarget', target: 'off' })
    commit(loaded, null, `Preset "${name}" applied`)
  }, [commit])

  const removePreset = useCallback((name: string) => {
    deletePreset(name)
    setPresetsVersion((value) => value + 1)
    dispatch({ type: 'setStatus', message: `Preset "${name}" deleted` })
  }, [])

  const copyShareLink = useCallback(async () => {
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
  }, [state.settings])

  // --- exports --------------------------------------------------------------
  const withArtwork = useCallback(async (action: (current: GlyphArtwork) => void | Promise<void>, success: string) => {
    if (!artwork) return
    dispatch({ type: 'setActionError', message: '' })
    try {
      await action(artwork)
      dispatch({ type: 'setStatus', message: success })
    } catch (error) {
      dispatch({ type: 'setActionError', message: error instanceof Error ? error.message : 'That export did not work.' })
      dispatch({ type: 'setStatus', message: 'Export failed' })
    }
  }, [artwork])

  // Render every frame FRESH from one captured settings snapshot. The live
  // frameCache is deliberately not consulted: it holds art at the DEFERRED
  // settings, and mixing it with fresh renders could export a clip whose frames
  // came from two different settings. The final status names the true frame
  // count so progress never freezes mid-render (e.g. "Rendered 12 frames").
  const renderAllFrames = useCallback(async () => {
    const source = state.source
    if (source?.kind !== 'animation') return null
    const settings = state.settings
    const frames: GlyphArtwork[] = []
    for (let index = 0; index < source.frames.length; index += 1) {
      frames.push(renderGlyphs(source.frames[index], settings))
      if (index % 8 === 0) {
        dispatch({ type: 'setStatus', message: `Rendering frame ${index + 1} of ${source.frames.length}` })
        await new Promise((resolve) => setTimeout(resolve))
      }
    }
    dispatch({ type: 'setStatus', message: `Rendered ${source.frames.length} frames` })
    return { frames, durations: source.durations }
  }, [state.source, state.settings])

  const handlePaste = useCallback((event: ClipboardEvent<HTMLDivElement>) => {
    const file = Array.from(event.clipboardData.items)
      .find((item) => item.type.startsWith('image/'))
      ?.getAsFile()
    if (file) {
      event.preventDefault()
      void loadFile(file)
    }
  }, [loadFile])

  const handleDrop = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragActive(false)
    const file = event.dataTransfer.files[0]
    if (!file) return
    if (file.type.startsWith('video/')) void loadVideo(file)
    else void loadFile(file)
  }, [loadVideo, loadFile, setDragActive])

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

  const value = useMemo<StoreValue>(() => ({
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
    setStatus,
    loadFile,
    loadVideo,
    loadBanner,
    loadDemo,
    startCamera,
    stopCamera,
    setFrameIndex: seekTo,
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
  }), [
    state,
    artwork,
    fidelity,
    messageFit,
    outputText,
    galleryImage,
    frameCount,
    update,
    patchSettings,
    changeMode,
    applyMessageTarget,
    setDragActive,
    setPreviewMode,
    setStatus,
    loadFile,
    loadVideo,
    loadBanner,
    loadDemo,
    startCamera,
    stopCamera,
    seekTo,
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
  ])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
