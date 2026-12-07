export const DEFAULT_PRIMARY = '#5433eb'

export type Rgb = [number, number, number]

export interface MeshSpot {
  x: number
  y: number
  rgb: Rgb
  free: boolean
}

export interface MeshTheme {
  primary: string
  spots: MeshSpot[]
  fallback: string
  glow: string
  ink: string
  ring: string
  accent: string
  accentSoft: string
  accentLine: string
  accentInk: string
}

export const INK_DARK = '#02172a'
export const INK_LIGHT = '#fafafa'
export const PAGE_BACKGROUND = '#040714'
export const RAISED_SURFACE = '#1e1f24'
