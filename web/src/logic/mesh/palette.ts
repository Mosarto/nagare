import { INK_DARK, INK_LIGHT, type MeshSpot, PAGE_BACKGROUND, type Rgb } from '../../models/theme'
import { type AccentColors, accentColors, liftToContrast, RING_FLOOR } from './accent'
import { contrast, hexToRgb, lch, rgbToHex, rgbToLab } from './color'

export type InkTone = 'dark' | 'light'

export const INK_FLOOR = 5
const LIGHTNESS_MIN = 0.4
const LIGHTNESS_MAX = 0.97
const LIGHTNESS_OFFSETS: readonly number[] = [0.05, 0, -0.04, 0.09]
const HUE_OFFSETS: readonly number[] = [-34, 0, 14, 28]
const CHROMA_SCALE: readonly number[] = [0.9, 1, 1, 0.85]
const NEUTRAL_HUE = 275
const POSITIONS: readonly (readonly [number, number])[] = [
  [0.44, 0.03],
  [0.6, 0.13],
  [0.74, 0.36],
  [0.92, 0.92],
]

const wrapHue = (h: number) => ((h % 360) + 360) % 360
const inkOf = (tone: InkTone): Rgb => hexToRgb(tone === 'dark' ? INK_DARK : INK_LIGHT)

export function inkTone(primary: Rgb): InkTone {
  return contrast(primary, inkOf('dark')) >= contrast(primary, inkOf('light')) ? 'dark' : 'light'
}

export const meshInk = (primary: string): string =>
  inkTone(hexToRgb(primary)) === 'dark' ? INK_DARK : INK_LIGHT

function settle(lightness: number, chroma: number, hue: number, tone: InkTone): Rgb {
  const ink = inkOf(tone)
  const step = tone === 'dark' ? 0.005 : -0.005
  const radians = (hue * Math.PI) / 180
  let l = Math.min(LIGHTNESS_MAX, Math.max(LIGHTNESS_MIN, lightness))
  let color = lch(l, chroma, radians)
  while (contrast(color, ink) < INK_FLOOR && l > 0.02 && l < 0.995) {
    l += step
    color = lch(l, chroma, radians)
  }
  return color
}

export function meshPalette(primary: string): MeshSpot[] {
  const rgb = hexToRgb(primary)
  const [L0, a0, b0] = rgbToLab(rgb)
  const chroma = Math.hypot(a0, b0)
  const hue = chroma < 0.01 ? NEUTRAL_HUE : wrapHue((Math.atan2(b0, a0) * 180) / Math.PI)
  const tone = inkTone(rgb)
  return LIGHTNESS_OFFSETS.map((offset, k) => ({
    x: POSITIONS[k]?.[0] ?? 0.5,
    y: POSITIONS[k]?.[1] ?? 0.5,
    rgb: settle(L0 + offset, chroma * (CHROMA_SCALE[k] ?? 1), wrapHue(hue + (HUE_OFFSETS[k] ?? 0)), tone),
    free: true,
  }))
}

export const ringColor = (primary: string): string =>
  rgbToHex(liftToContrast(primary, RING_FLOOR, PAGE_BACKGROUND))

export const accentOf = (primary: string): AccentColors =>
  accentColors(primary, (rgb) => (inkTone(rgb) === 'dark' ? INK_DARK : INK_LIGHT))

export function meshFallback(spots: readonly MeshSpot[]): string {
  const layers = spots.map(
    (s) =>
      `radial-gradient(90% 60% at ${s.x * 100}% ${s.y * 100}%, rgb(${s.rgb.join(' ')}) 0%, transparent 70%)`,
  )
  const base = spots[1]?.rgb ?? [0, 0, 0]
  return `${layers.join(', ')}, rgb(${base.join(' ')})`
}

export function meshGlow(spots: readonly MeshSpot[]): string {
  const rgb = spots[1]?.rgb ?? [255, 255, 255]
  return `rgb(${rgb.join(' ')} / 0.55)`
}
