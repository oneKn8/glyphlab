// Ambient declarations for the WebCodecs ImageDecoder API. TypeScript's
// lib.dom already ships VideoFrame (referenced below) but not ImageDecoder, so
// only the decoder surface we actually use is declared here, precisely typed.

interface ImageDecoderInit {
  type: string
  data: BufferSource | ReadableStream<Uint8Array>
  colorSpaceConversion?: ColorSpaceConversion
  desiredWidth?: number
  desiredHeight?: number
  preferAnimation?: boolean
  transfer?: ArrayBuffer[]
}

interface ImageDecodeOptions {
  frameIndex?: number
  completeFramesOnly?: boolean
}

interface ImageDecodeResult {
  image: VideoFrame
  complete: boolean
}

interface ImageTrack {
  readonly animated: boolean
  readonly frameCount: number
  readonly repetitionCount: number
  selected: boolean
}

interface ImageTrackList {
  readonly ready: Promise<void>
  readonly length: number
  readonly selectedIndex: number
  readonly selectedTrack: ImageTrack | null
  readonly [index: number]: ImageTrack
}

declare class ImageDecoder {
  constructor(init: ImageDecoderInit)
  readonly complete: boolean
  readonly completed: Promise<void>
  readonly tracks: ImageTrackList
  readonly type: string
  decode(options?: ImageDecodeOptions): Promise<ImageDecodeResult>
  reset(): void
  close(): void
  static isTypeSupported(type: string): Promise<boolean>
}
