import type { RenderSettings, Sample } from './types'

export function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value))
}

export function hexToRgb(hex: string) {
  const normalized = hex.replace('#', '')
  const value = Number.parseInt(normalized.length === 3
    ? normalized.split('').map((part) => part + part).join('')
    : normalized, 16)
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  }
}

export function mixColor(
  from: { r: number; g: number; b: number },
  to: { r: number; g: number; b: number },
  amount: number,
) {
  return {
    r: Math.round(from.r + (to.r - from.r) * amount),
    g: Math.round(from.g + (to.g - from.g) * amount),
    b: Math.round(from.b + (to.b - from.b) * amount),
  }
}

export function cssRgb(r: number, g: number, b: number) {
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`
}

function linearizeSrgb(channel: number) {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function encodeSrgb(value: number) {
  return value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055
}

export function perceivedLuminance(r: number, g: number, b: number) {
  const linear = 0.2126 * linearizeSrgb(r) + 0.7152 * linearizeSrgb(g) + 0.0722 * linearizeSrgb(b)
  return clamp(encodeSrgb(linear))
}

export function cellColor(sample: Sample, settings: RenderSettings) {
  if (settings.colorMode === 'source') return cssRgb(sample.r, sample.g, sample.b)
  if (settings.colorMode === 'duotone') {
    const background = hexToRgb(settings.background)
    const foreground = hexToRgb(settings.foreground)
    const mixed = mixColor(background, foreground, sample.luminance)
    return cssRgb(mixed.r, mixed.g, mixed.b)
  }
  return settings.foreground
}
