import { fold } from '../../models/text'

export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export const parsePage = (raw: unknown): number | undefined => {
  const n = typeof raw === 'number' ? raw : Number(raw)
  return Number.isInteger(n) && n > 1 ? n : undefined
}

export const catalogPathOf = (title: string): '/animes' | '/filmes' | undefined =>
  /filme|movie/i.test(title) ? '/filmes' : /anime|series/i.test(fold(title)) ? '/animes' : undefined

export const initialOf = (email: string): string => email.trim().charAt(0) || '?'
