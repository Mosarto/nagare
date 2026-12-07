import { DEFAULT_PRIMARY, type Rgb } from '../../models/theme'

export type Lab = [number, number, number]

const toLinear = (u: number) => (u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4)
const toSrgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055)

export function hexToRgb(hex: string): Rgb {
  const clean = /^#[0-9a-f]{6}$/i.test(hex) ? hex : DEFAULT_PRIMARY
  return [1, 3, 5].map((i) => Number.parseInt(clean.slice(i, i + 2), 16)) as Rgb
}

export function rgbToLab(color: Rgb): Lab {
  const [r, g, b] = color.map((v) => toLinear(v / 255)) as Rgb
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function labToLinear([L, a, b]: Lab): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

export const labToRgb = (color: Lab): Rgb =>
  labToLinear(color).map((v) => Math.min(255, Math.max(0, Math.round(toSrgb(v) * 255)))) as Rgb

export function luminance(color: Rgb): number {
  const [r, g, b] = color.map((v) => toLinear(v / 255)) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export const contrastWithBlack = (color: Rgb) => (luminance(color) + 0.05) / 0.05

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

export const rgbToHex = (color: Rgb): string =>
  `#${color
    .map((v) =>
      Math.min(255, Math.max(0, Math.round(v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`

export function lch(L: number, C: number, hue: number): Rgb {
  for (let chroma = C; ; chroma *= 0.92) {
    const lab: Lab = [L, chroma * Math.cos(hue), chroma * Math.sin(hue)]
    if (labToLinear(lab).every((v) => v >= -0.001 && v <= 1.001) || chroma < 0.002) return labToRgb(lab)
  }
}
