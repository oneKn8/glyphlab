import { createContext, useContext, type ClipboardEvent, type DragEvent, type RefObject } from 'react'
import {
  DEFAULT_SETTINGS,
  type GlyphArtwork,
  type GlyphMode,
  type RenderSettings,
} from '../lib/glyph-engine'
import {
  columnsForMessageTarget,
  estimateMessageFit,
  MESSAGE_TARGETS,
  type MessageTarget,
} from '../lib/message-safe'
import { makeDemo, type SourceImage } from '../lib/sources/still'

export type PreviewMode = 'art' | 'source'

export type DemoKind = 'face' | 'landscape' | 'orb'

export const MODES: Array<{ id: GlyphMode; label: string; short: string }> = [
  { id: 'ascii', label: 'ASCII', short: 'Classic density ramp' },
  { id: 'blocks', label: 'Blocks', short: 'Unicode shades' },
  { id: 'braille', label: 'Braille', short: '2×4 micro-pixels' },
  { id: 'emoji', label: 'Emoji', short: 'Color mosaic' },
  { id: 'custom', label: 'Custom', short: 'Your glyph ramp' },
  { id: 'illusion', label: 'Illusion', short: 'Squint to reveal' },
]

export const MODE_DEFAULTS: Record<GlyphMode, Partial<RenderSettings>> = {
  ascii: { columns: 72, dither: 'none', contrast: 12, threshold: 0.5 },
  contour: { columns: 88, dither: 'none', contrast: 22, edge: 30, threshold: 0.35 },
  blocks: { columns: 64, dither: 'bayer', contrast: 18, threshold: 0.5 },
  braille: { columns: 64, dither: 'floyd', contrast: 20, threshold: 0.5 },
  halftone: { columns: 84, dither: 'none', contrast: 16, threshold: 0.5, colorMode: 'mono' },
  emoji: { columns: 28, dither: 'none', contrast: 8, colorMode: 'source' },
  custom: { columns: 64, dither: 'none', contrast: 14 },
  illusion: { columns: 72, dither: 'bayer', contrast: 36, edge: 18 },
}

export interface StoreState {
  source: SourceImage | null
  settings: RenderSettings
  messageTarget: MessageTarget
  dragActive: boolean
  sourceError: string
  actionError: string
  status: string
  previewMode: PreviewMode
}

export type StoreAction =
  | { type: 'updateSetting'; patch: Partial<RenderSettings> }
  | { type: 'changeMode'; mode: GlyphMode }
  | { type: 'applyMessageTarget'; target: MessageTarget }
  | { type: 'setDragActive'; value: boolean }
  | { type: 'setPreviewMode'; mode: PreviewMode }
  | { type: 'setStatus'; message: string }
  | { type: 'setActionError'; message: string }
  | { type: 'loadStart' }
  | { type: 'fileLoaded'; source: SourceImage }
  | { type: 'loadError'; message: string }
  | { type: 'demoLoaded'; source: SourceImage; status: string }

export function createInitialState(): StoreState {
  return {
    source: makeDemo('face'),
    settings: DEFAULT_SETTINGS,
    messageTarget: 'off',
    dragActive: false,
    sourceError: '',
    actionError: '',
    status: 'Ready',
    previewMode: 'art',
  }
}

export function storeReducer(state: StoreState, action: StoreAction): StoreState {
  switch (action.type) {
    case 'updateSetting':
      return { ...state, settings: { ...state.settings, ...action.patch } }
    case 'changeMode': {
      const label = MODES.find((item) => item.id === action.mode)?.label
      return {
        ...state,
        settings: { ...state.settings, ...MODE_DEFAULTS[action.mode], mode: action.mode },
        messageTarget: 'off',
        status: `${label} renderer selected`,
      }
    }
    case 'applyMessageTarget': {
      const columns = columnsForMessageTarget(state.settings.mode, action.target, state.settings.customRamp)
      const settings = columns ? { ...state.settings, columns } : state.settings
      return {
        ...state,
        messageTarget: action.target,
        settings,
        status: action.target === 'off'
          ? 'Flexible screen target'
          : `${MESSAGE_TARGETS[action.target].label} safe width applied`,
      }
    }
    case 'setDragActive':
      return { ...state, dragActive: action.value }
    case 'setPreviewMode':
      return { ...state, previewMode: action.mode }
    case 'setStatus':
      return { ...state, status: action.message }
    case 'setActionError':
      return { ...state, actionError: action.message }
    case 'loadStart':
      return { ...state, sourceError: '', status: 'Opening image…' }
    case 'fileLoaded':
      return { ...state, source: action.source, previewMode: 'art', status: 'Image rendered locally' }
    case 'loadError':
      return { ...state, sourceError: action.message, status: 'Image failed to open' }
    case 'demoLoaded':
      return { ...state, source: action.source, status: action.status }
    default:
      return state
  }
}

export interface StoreValue {
  state: StoreState
  fileInputRef: RefObject<HTMLInputElement | null>
  artwork: GlyphArtwork | null
  messageFit: ReturnType<typeof estimateMessageFit> | null
  outputText: string
  update: <K extends keyof RenderSettings>(key: K, value: RenderSettings[K]) => void
  changeMode: (mode: GlyphMode) => void
  applyMessageTarget: (target: MessageTarget) => void
  setDragActive: (value: boolean) => void
  setPreviewMode: (mode: PreviewMode) => void
  loadFile: (file?: File) => Promise<void>
  loadDemo: (kind: DemoKind) => void
  withArtwork: (action: (artwork: GlyphArtwork) => void | Promise<void>, success: string) => Promise<void>
  handlePaste: (event: ClipboardEvent<HTMLDivElement>) => void
  handleDrop: (event: DragEvent<HTMLDivElement>) => void
}

export const StoreContext = createContext<StoreValue | null>(null)

export function useStore(): StoreValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useStore must be used within a StoreProvider')
  return value
}
