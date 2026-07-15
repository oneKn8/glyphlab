import { createContext, useContext, type ClipboardEvent, type DragEvent, type RefObject } from 'react'
import {
  DEFAULT_SETTINGS,
  type GlyphArtwork,
  type GlyphMode,
  type RenderSettings,
} from '../lib/glyph-engine'
import { estimateMessageFit, type MessageTarget } from '../lib/message-safe'
import type { CameraState } from '../lib/sources/camera'
import type { FidelityResult } from '../lib/fidelity'
import type { SettingsPatch, StylePreset } from '../lib/presets'

export type PreviewMode = 'art' | 'source'

export type DemoKind = 'face' | 'landscape' | 'orb'

// A source slot is one of three shapes. Still and animation carry pixel data and
// a preview URL; live carries no stored pixels (frames arrive from the camera
// manager and never leave the device).
export type SourceSlot =
  | {
      kind: 'still'
      name: string
      imageData: ImageData
      previewUrl: string
      width: number
      height: number
    }
  | {
      kind: 'animation'
      name: string
      frames: ImageData[]
      durations: number[]
      previewUrl: string
      width: number
      height: number
    }
  | {
      kind: 'live'
      name: string
      width: number
      height: number
    }

// Visual order across the whole picker. This order is the single source of truth
// for the number-key shortcuts: keys 1-9 select the first nine entries here, in
// exactly the order the ModePicker paints them (Text signal, then Block signal,
// then the first key of Craft). Craft entries past index 8 carry no shortcut.
export const MODES: Array<{ id: GlyphMode; label: string; short: string }> = [
  // Text signal
  { id: 'ascii', label: 'ASCII', short: 'Classic density ramp' },
  { id: 'contour', label: 'Contour', short: 'Edge-directed line art' },
  { id: 'braille', label: 'Braille', short: '2x4 micro-pixels' },
  { id: 'custom', label: 'Custom', short: 'Your glyph ramp' },
  { id: 'illusion', label: 'Illusion', short: 'Squint to reveal' },
  // Block signal
  { id: 'blocks', label: 'Blocks', short: 'Unicode shade cells' },
  { id: 'halftone', label: 'Halftone', short: 'Print dot screen' },
  { id: 'pixels', label: 'Terminal pixels', short: 'Half-block full color' },
  { id: 'emoji', label: 'Emoji', short: 'Color tile mosaic' },
  // Craft patterns
  { id: 'lego', label: 'LEGO', short: 'Plate mosaic' },
  { id: 'perler', label: 'Perler', short: 'Fuse-bead panel' },
  { id: 'stitch', label: 'Cross-stitch', short: 'DMC floss chart' },
  { id: 'knit', label: 'Knitting', short: 'Stitch chart' },
  { id: 'mc', label: 'Minecraft', short: 'Block wall' },
]

// The labeled sections the ModePicker renders, in visual order. Every id here
// also appears in MODES; the two must stay in the same overall order so the
// number-key shortcuts line up with what the eye sees.
export const MODE_SECTIONS: Array<{ title: string; modes: GlyphMode[] }> = [
  { title: 'Text signal', modes: ['ascii', 'contour', 'braille', 'custom', 'illusion'] },
  { title: 'Block signal', modes: ['blocks', 'halftone', 'pixels', 'emoji'] },
  { title: 'Craft patterns', modes: ['lego', 'perler', 'stitch', 'knit', 'mc'] },
]

export interface StoreState {
  source: SourceSlot | null
  settings: RenderSettings
  messageTarget: MessageTarget
  dragActive: boolean
  sourceError: string
  actionError: string
  status: string
  previewMode: PreviewMode
  // Motion playback.
  frameIndex: number
  playing: boolean
  loop: boolean
  fps: number
  // Live camera.
  cameraState: CameraState
  // A non-empty label marks a long-running op (video decode, motion export).
  busy: string
  // History button enablement, mirrored out of the imperative history store.
  canUndo: boolean
  canRedo: boolean
}

export type StoreAction =
  | { type: 'commitSettings'; settings: RenderSettings; canUndo: boolean; canRedo: boolean; status?: string }
  | { type: 'setMessageTarget'; target: MessageTarget }
  | { type: 'setDragActive'; value: boolean }
  | { type: 'setPreviewMode'; mode: PreviewMode }
  | { type: 'setStatus'; message: string }
  | { type: 'setActionError'; message: string }
  | { type: 'setSourceError'; message: string }
  | { type: 'setBusy'; label: string }
  | { type: 'setSource'; source: SourceSlot; status: string; fps: number }
  | { type: 'setFrameIndex'; index: number }
  | { type: 'setPlaying'; value: boolean }
  | { type: 'setLoop'; value: boolean }
  | { type: 'setCameraState'; state: CameraState }
  | { type: 'setLiveDimensions'; width: number; height: number }

export function createInitialState(): StoreState {
  return {
    source: null,
    settings: DEFAULT_SETTINGS,
    messageTarget: 'off',
    dragActive: false,
    sourceError: '',
    actionError: '',
    status: 'Ready',
    previewMode: 'art',
    frameIndex: 0,
    playing: false,
    loop: true,
    fps: 0,
    cameraState: 'idle',
    busy: '',
    canUndo: false,
    canRedo: false,
  }
}

export function storeReducer(state: StoreState, action: StoreAction): StoreState {
  switch (action.type) {
    case 'commitSettings':
      return {
        ...state,
        settings: action.settings,
        canUndo: action.canUndo,
        canRedo: action.canRedo,
        status: action.status ?? state.status,
      }
    case 'setMessageTarget':
      return { ...state, messageTarget: action.target }
    case 'setDragActive':
      return { ...state, dragActive: action.value }
    case 'setPreviewMode':
      return { ...state, previewMode: action.mode }
    case 'setStatus':
      return { ...state, status: action.message }
    case 'setActionError':
      return { ...state, actionError: action.message }
    case 'setSourceError':
      return { ...state, sourceError: action.message, status: action.message ? 'Source failed to open' : state.status }
    case 'setBusy':
      return { ...state, busy: action.label }
    case 'setSource':
      return {
        ...state,
        source: action.source,
        previewMode: 'art',
        frameIndex: 0,
        playing: action.source.kind === 'animation',
        fps: action.fps,
        sourceError: '',
        actionError: '',
        messageTarget: 'off',
        status: action.status,
      }
    case 'setFrameIndex':
      return { ...state, frameIndex: action.index }
    case 'setPlaying':
      return { ...state, playing: action.value }
    case 'setLoop':
      return { ...state, loop: action.value }
    case 'setCameraState':
      return { ...state, cameraState: action.state }
    case 'setLiveDimensions':
      if (state.source?.kind !== 'live') return state
      if (state.source.width === action.width && state.source.height === action.height) return state
      return { ...state, source: { ...state.source, width: action.width, height: action.height } }
    default:
      return state
  }
}

export interface StoreValue {
  state: StoreState
  fileInputRef: RefObject<HTMLInputElement | null>
  // The artwork for the currently displayed frame (still, current animation
  // frame, or the latest live snapshot), rendered at the deferred settings.
  artwork: GlyphArtwork | null
  fidelity: FidelityResult | null
  messageFit: ReturnType<typeof estimateMessageFit> | null
  outputText: string
  // Low-column source image used for gallery thumbnails; changes only when the
  // source changes, not on every slider move.
  galleryImage: ImageData | null
  // Latest live camera frame, for the preview render loop (ref, not state, so
  // it does not trigger re-renders at frame rate).
  cameraFrameRef: RefObject<ImageData | null>
  frameCount: number
  update: <K extends keyof RenderSettings>(key: K, value: RenderSettings[K]) => void
  patchSettings: (patch: SettingsPatch, status: string) => void
  changeMode: (mode: GlyphMode) => void
  applyMessageTarget: (target: MessageTarget) => void
  setDragActive: (value: boolean) => void
  setPreviewMode: (mode: PreviewMode) => void
  // Thin status setter, so a caller outside the store (e.g. the motion export
  // panel) can report a terminal status through the single aria-live region.
  setStatus: (message: string) => void
  loadFile: (file?: File) => Promise<void>
  loadVideo: (file?: File) => Promise<void>
  loadBanner: (text: string) => void
  loadDemo: (kind: DemoKind) => void
  startCamera: () => Promise<void>
  stopCamera: () => void
  // Transport.
  setFrameIndex: (index: number) => void
  togglePlay: () => void
  setLoop: (value: boolean) => void
  step: (delta: number) => void
  // History.
  undo: () => void
  redo: () => void
  // Studio.
  applyStyle: (style: StylePreset) => void
  savePresetAs: (name: string) => boolean
  applyPreset: (name: string) => void
  removePreset: (name: string) => void
  presetsVersion: number
  copyShareLink: () => Promise<void>
  // Exports.
  withArtwork: (action: (artwork: GlyphArtwork) => void | Promise<void>, success: string) => Promise<void>
  renderAllFrames: () => Promise<{ frames: GlyphArtwork[]; durations: number[] } | null>
  handlePaste: (event: ClipboardEvent<HTMLDivElement>) => void
  handleDrop: (event: DragEvent<HTMLDivElement>) => void
}

export const StoreContext = createContext<StoreValue | null>(null)

export function useStore(): StoreValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useStore must be used within a StoreProvider')
  return value
}
