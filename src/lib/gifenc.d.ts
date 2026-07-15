// Ambient declarations for gifenc 1.0.3. The package ships an ESM/CJS bundle
// with no bundled types; this mirrors the public API documented in its README
// (GIFEncoder / quantize / applyPalette) that the motion exporter depends on.

declare module 'gifenc' {
  export type GifPalette = number[][]

  export type GifPixelFormat = 'rgb565' | 'rgb444' | 'rgba4444'

  export interface QuantizeOptions {
    format?: GifPixelFormat
    oneBitAlpha?: boolean | number
    clearAlpha?: boolean
    clearAlphaThreshold?: number
    clearAlphaColor?: number
  }

  export function quantize(
    rgba: Uint8Array | Uint8ClampedArray,
    maxColors: number,
    options?: QuantizeOptions,
  ): GifPalette

  export function applyPalette(
    rgba: Uint8Array | Uint8ClampedArray,
    palette: GifPalette,
    format?: GifPixelFormat,
  ): Uint8Array

  export interface WriteFrameOptions {
    palette?: GifPalette
    first?: boolean
    transparent?: boolean
    transparentIndex?: number
    delay?: number
    repeat?: number
    dispose?: number
  }

  export interface GifEncoderInstance {
    writeFrame(index: Uint8Array, width: number, height: number, options?: WriteFrameOptions): void
    finish(): void
    bytes(): Uint8Array
    bytesView(): Uint8Array
    reset(): void
    writeHeader(): void
    readonly buffer: ArrayBuffer
  }

  export interface GifEncoderOptions {
    auto?: boolean
    initialCapacity?: number
  }

  export function GIFEncoder(options?: GifEncoderOptions): GifEncoderInstance
}
