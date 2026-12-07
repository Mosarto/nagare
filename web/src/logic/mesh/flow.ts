import type { MeshSpot } from '../../models/theme'

export const FLOW = {
  startTime: 20.75,
  speed: 0.36,
  fps: 30,
  density: 0.4,
  maxSide: 320,
  distortion: 0.6,
  swirl: 0.1,
  maxStep: 0.05,
} as const

const fract = (x: number) => x - Math.floor(x)
const smooth = (e: number) => {
  const t = Math.min(1, Math.max(0, e))
  return t * t * (3 - 2 * t)
}

function lissajous(i: number, t: number): [number, number] {
  const n = i * 0.37
  const o = 0.6 + fract(i / 3) * 0.9
  const r = 0.8 + fract((i + 1) / 4)
  return [0.5 + 0.5 * Math.sin(t * o + n), 0.5 + 0.5 * Math.cos(t * r + n * 1.5)]
}

export function advanceTime(time: number, elapsedMs: number): number {
  return time + FLOW.speed * Math.min(FLOW.maxStep, elapsedMs / 1000)
}

export function frameSize(viewportW: number, viewportH: number): { w: number; h: number } {
  const k = Math.min(FLOW.density, FLOW.maxSide / Math.max(viewportW, viewportH, 1))
  return { w: Math.max(1, Math.round(viewportW * k)), h: Math.max(1, Math.round(viewportH * k)) }
}

export function paintMesh(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  spots: readonly MeshSpot[],
  time: number = FLOW.startTime,
  distortion: number = FLOW.distortion,
  swirl: number = FLOW.swirl,
): void {
  const positions = spots.map((spot, i) => {
    const now = lissajous(i, time)
    const start = lissajous(i, FLOW.startTime)
    return spot.free ? now : [spot.x + 0.2 * (now[0] - start[0]), spot.y + 0.2 * (now[1] - start[1])]
  })
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      let x = (i + 0.5) / w
      let y = (j + 0.5) / h
      const d = smooth(Math.hypot(x - 0.5, y - 0.5))
      const near = 1 - d
      for (let k = 1; k <= 2; k++) {
        x +=
          ((distortion * near) / k) *
          Math.sin(time + k * 0.4 * smooth(y)) *
          Math.cos(0.2 * time + k * 2.4 * smooth(y))
        y += ((distortion * near) / k) * Math.cos(time + k * 2 * smooth(x))
      }
      const angle = -3 * swirl * d
      const cs = Math.cos(angle)
      const sn = Math.sin(angle)
      const dx = x - 0.5
      const dy = y - 0.5
      x = cs * dx - sn * dy + 0.5
      y = sn * dx + cs * dy + 0.5
      let r = 0
      let g = 0
      let b = 0
      let total = 0
      for (let s = 0; s < spots.length; s++) {
        const spot = spots[s]
        const pos = positions[s]
        if (!spot || !pos) continue
        const ex = x - (pos[0] ?? 0)
        const ey = y - (pos[1] ?? 0)
        const d2 = ex * ex + ey * ey
        const weight = 1 / (d2 * d2 + 1e-4)
        r += spot.rgb[0] * weight
        g += spot.rgb[1] * weight
        b += spot.rgb[2] * weight
        total += weight
      }
      const o = (j * w + i) * 4
      data[o] = r / total
      data[o + 1] = g / total
      data[o + 2] = b / total
      data[o + 3] = 255
    }
  }
}
