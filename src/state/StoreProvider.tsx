import {
  useDeferredValue,
  useMemo,
  useReducer,
  useRef,
  type ClipboardEvent,
  type DragEvent,
  type ReactNode,
} from 'react'
import { renderGlyphs, type GlyphArtwork, type GlyphMode, type RenderSettings } from '../lib/glyph-engine'
import { estimateMessageFit, toMessageSafeText, type MessageTarget } from '../lib/message-safe'
import { decodeFile, makeDemo } from '../lib/sources/still'
import {
  createInitialState,
  StoreContext,
  storeReducer,
  type DemoKind,
  type PreviewMode,
  type StoreValue,
} from './store'

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(storeReducer, undefined, createInitialState)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const deferredSettings = useDeferredValue(state.settings)
  const artwork = useMemo(
    () => state.source ? renderGlyphs(state.source.imageData, deferredSettings) : null,
    [state.source, deferredSettings],
  )
  const messageFit = useMemo(
    () => artwork ? estimateMessageFit(artwork, state.settings.mode, state.messageTarget) : null,
    [artwork, state.settings.mode, state.messageTarget],
  )

  const outputText = artwork
    ? state.messageTarget === 'off' ? artwork.text : toMessageSafeText(artwork.text, state.settings.mode)
    : ''

  const update = <K extends keyof RenderSettings>(key: K, value: RenderSettings[K]) => {
    dispatch({ type: 'updateSetting', patch: { [key]: value } as Partial<RenderSettings> })
  }

  const changeMode = (mode: GlyphMode) => dispatch({ type: 'changeMode', mode })

  const applyMessageTarget = (target: MessageTarget) => dispatch({ type: 'applyMessageTarget', target })

  const setDragActive = (value: boolean) => dispatch({ type: 'setDragActive', value })

  const setPreviewMode = (mode: PreviewMode) => dispatch({ type: 'setPreviewMode', mode })

  const loadFile = async (file?: File) => {
    if (!file) return
    dispatch({ type: 'loadStart' })
    try {
      const next = await decodeFile(file)
      if (state.source?.previewUrl.startsWith('blob:')) URL.revokeObjectURL(state.source.previewUrl)
      dispatch({ type: 'fileLoaded', source: next })
    } catch (error) {
      dispatch({ type: 'loadError', message: error instanceof Error ? error.message : 'Could not open that image.' })
    }
  }

  const loadDemo = (kind: DemoKind) => {
    dispatch({ type: 'demoLoaded', source: makeDemo(kind), status: `${kind} study loaded` })
  }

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

  const value: StoreValue = {
    state,
    fileInputRef,
    artwork,
    messageFit,
    outputText,
    update,
    changeMode,
    applyMessageTarget,
    setDragActive,
    setPreviewMode,
    loadFile,
    loadDemo,
    withArtwork,
    handlePaste,
    handleDrop,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
