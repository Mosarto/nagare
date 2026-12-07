import { PAGE_BACKGROUND, RAISED_SURFACE, type Rgb } from '../../models/theme'
import { contrast, hexToRgb, lch, rgbToHex, rgbToLab } from './color'

export interface AccentColors {
  text: string
  ring: string
  soft: string
  line: string
  ink: string
}

export const TEXT_FLOOR = 4.5
export const NON_TEXT_FLOOR = 3
export const RING_FLOOR = 3.6
const NEUTRAL_HUE = 275
const LIGHT_STEP = 0.008
const MAX_LIGHTNESS = 0.995

export function liftToContrast(primary: string, floor: number, background: string): Rgb {
  const base = hexToRgb(primary)
  const page = hexToRgb(background)
  const [lightness, a, b] = rgbToLab(base)
  const chroma = Math.hypot(a, b)
  const hue = chroma < 0.01 ? (NEUTRAL_HUE * Math.PI) / 180 : Math.atan2(b, a)
  if (contrast(base, page) >= floor) return base
  let level = lightness
  let color = base
  while (contrast(color, page) < floor && level < MAX_LIGHTNESS) {
    level += LIGHT_STEP
    color = lch(level, chroma, hue)
  }
  return contrast(color, page) >= floor ? color : [255, 255, 255]
}

const alpha = (color: Rgb, value: number) => `rgb(${color.join(' ')} / ${value})`

export function accentColors(primary: string, ink: (rgb: Rgb) => string): AccentColors {
  const text = liftToContrast(primary, TEXT_FLOOR, RAISED_SURFACE)
  const ring = liftToContrast(primary, RING_FLOOR, PAGE_BACKGROUND)
  return {
    text: rgbToHex(text),
    ring: rgbToHex(ring),
    soft: alpha(ring, 0.16),
    line: alpha(ring, 0.5),
    ink: ink(ring),
  }
}
