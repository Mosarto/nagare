import type { Audio } from './text'

export interface MediaRef {
  id: string
  title: string | null
  subtitle: string | null
  image: string | null
  seriesId?: string | null
  thumb?: string | null
  audio?: Audio | null
}

export interface Progress {
  id: string
  positionSec: number
  durationSec: number
  updatedAt: number
}

export interface HistoryEntry extends MediaRef {
  watchedAt: number
}

export interface Favourite extends MediaRef {
  addedAt: number
}

export interface Tracking {
  progress: Record<string, Progress>
  history: HistoryEntry[]
  favourites: Favourite[]
  dismissed?: Record<string, number>
}

export interface RemovedHistory {
  history: HistoryEntry[]
  progress: Record<string, Progress>
}

export const EMPTY_TRACKING: Tracking = { progress: {}, history: [], favourites: [] }

export const HISTORY_LIMIT = 200
export const FINISHED_RATIO = 0.92
