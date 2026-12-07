import {
  EMPTY_TRACKING,
  type Favourite,
  FINISHED_RATIO,
  HISTORY_LIMIT,
  type HistoryEntry,
  type MediaRef,
  type Progress,
  type RemovedHistory,
  type Tracking,
} from '../models/tracking'

export const progressRatio = (progress: Progress | undefined): number =>
  progress && progress.durationSec > 0 ? Math.min(1, progress.positionSec / progress.durationSec) : 0

export const isFinished = (progress: Progress | undefined): boolean =>
  progressRatio(progress) >= FINISHED_RATIO

export const SKIP_TAIL_SEC = 30
export const MIN_RESUME_SEC = 5

export function resumeStart(progress: Progress | undefined, durationSec: number): number {
  if (!progress || isFinished(progress)) return 0
  const position = Math.floor(progress.positionSec)
  if (position < MIN_RESUME_SEC) return 0
  if (durationSec > 0 && durationSec - position <= SKIP_TAIL_SEC) return 0
  return position
}

export const resumePosition = (progress: Progress | undefined): number =>
  progress && !isFinished(progress) ? Math.max(0, Math.floor(progress.positionSec)) : 0

export function recordProgress(
  tracking: Tracking,
  ref: MediaRef,
  positionSec: number,
  durationSec: number,
  now: number,
): Tracking {
  const progress: Progress = {
    id: ref.id,
    positionSec: Math.max(0, positionSec),
    durationSec: Math.max(0, durationSec),
    updatedAt: now,
  }
  const history = [
    { ...ref, watchedAt: now },
    ...tracking.history.filter((entry) => entry.id !== ref.id),
  ].slice(0, HISTORY_LIMIT)
  return { ...tracking, progress: { ...tracking.progress, [ref.id]: progress }, history }
}

export const seriesOfEpisode = (tracking: Tracking, id: string): string | null =>
  tracking.history.find((entry) => entry.id === id)?.seriesId ?? null

export const isFavourite = (tracking: Tracking, id: string): boolean =>
  tracking.favourites.some((favourite) => favourite.id === id)

export function toggleFavourite(tracking: Tracking, ref: MediaRef, now: number): Tracking {
  if (isFavourite(tracking, ref.id))
    return { ...tracking, favourites: tracking.favourites.filter((favourite) => favourite.id !== ref.id) }
  const added: Favourite = { ...ref, addedAt: now }
  return { ...tracking, favourites: [added, ...tracking.favourites] }
}

export const removeFromHistory = (tracking: Tracking, id: string): Tracking => ({
  ...tracking,
  history: tracking.history.filter((entry) => entry.id !== id),
  progress: Object.fromEntries(Object.entries(tracking.progress).filter(([key]) => key !== id)),
})

export const clearHistory = (tracking: Tracking): Tracking => ({
  progress: {},
  history: [],
  favourites: tracking.favourites,
})

export const continueWatching = (tracking: Tracking) =>
  tracking.history.filter((entry) => {
    const progress = tracking.progress[entry.id]
    return progress !== undefined && !isFinished(progress) && progress.positionSec > 0
  })

const asNumber = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback
const asText = (value: unknown): string | null => (typeof value === 'string' && value ? value : null)

function asRef(raw: unknown): MediaRef | null {
  if (typeof raw !== 'object' || raw === null) return null
  const entry = raw as Record<string, unknown>
  if (typeof entry.id !== 'string' || !entry.id) return null
  return {
    id: entry.id,
    title: asText(entry.title),
    subtitle: asText(entry.subtitle),
    image: asText(entry.image),
    seriesId: asText(entry.seriesId),
    thumb: asText(entry.thumb),
    audio: entry.audio === 'dub' || entry.audio === 'sub' ? entry.audio : null,
  }
}

export function normalizeTracking(raw: unknown): Tracking {
  if (typeof raw !== 'object' || raw === null) return EMPTY_TRACKING
  const source = raw as Record<string, unknown>
  const progress: Record<string, Progress> = {}
  const rawProgress = typeof source.progress === 'object' && source.progress ? source.progress : {}
  for (const [id, value] of Object.entries(rawProgress)) {
    const item = value as Record<string, unknown> | null
    if (!item || typeof item !== 'object') continue
    progress[id] = {
      id,
      positionSec: Math.max(0, asNumber(item.positionSec, 0)),
      durationSec: Math.max(0, asNumber(item.durationSec, 0)),
      updatedAt: asNumber(item.updatedAt, 0),
    }
  }
  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
  const history: HistoryEntry[] = []
  for (const item of list(source.history)) {
    const ref = asRef(item)
    if (!ref) continue
    const watchedAt = asNumber((item as Record<string, unknown>).watchedAt, progress[ref.id]?.updatedAt ?? 0)
    history.push({ ...ref, watchedAt })
  }
  const favourites: Favourite[] = []
  for (const item of list(source.favourites)) {
    const ref = asRef(item)
    if (ref) favourites.push({ ...ref, addedAt: asNumber((item as Record<string, unknown>).addedAt, 0) })
  }
  const dismissed: Record<string, number> = {}
  if (typeof source.dismissed === 'object' && source.dismissed)
    for (const [key, at] of Object.entries(source.dismissed)) dismissed[key] = asNumber(at, 0)
  return Object.keys(dismissed).length > 0
    ? { progress, history, favourites, dismissed }
    : { progress, history, favourites }
}

export function takeFromHistory(tracking: Tracking, ids: readonly string[]): RemovedHistory {
  const wanted = new Set(ids)
  return {
    history: tracking.history.filter((entry) => wanted.has(entry.id)),
    progress: Object.fromEntries(Object.entries(tracking.progress).filter(([id]) => wanted.has(id))),
  }
}

export function removeManyFromHistory(tracking: Tracking, ids: readonly string[]): Tracking {
  const wanted = new Set(ids)
  return {
    ...tracking,
    history: tracking.history.filter((entry) => !wanted.has(entry.id)),
    progress: Object.fromEntries(Object.entries(tracking.progress).filter(([id]) => !wanted.has(id))),
  }
}

export function restoreHistory(tracking: Tracking, removed: RemovedHistory): Tracking {
  const present = new Set(tracking.history.map((entry) => entry.id))
  const history = [...tracking.history, ...removed.history.filter((entry) => !present.has(entry.id))]
    .sort((a, b) => b.watchedAt - a.watchedAt)
    .slice(0, HISTORY_LIMIT)
  return { ...tracking, history, progress: { ...removed.progress, ...tracking.progress } }
}

export const removeFavourite = (tracking: Tracking, id: string): Tracking => ({
  ...tracking,
  favourites: tracking.favourites.filter((favourite) => favourite.id !== id),
})

export function restoreFavourite(tracking: Tracking, favourite: Favourite): Tracking {
  if (isFavourite(tracking, favourite.id)) return tracking
  const favourites = [...tracking.favourites, favourite].sort((a, b) => b.addedAt - a.addedAt)
  return { ...tracking, favourites }
}

export const dismissSeries = (tracking: Tracking, key: string, now: number): Tracking => ({
  ...tracking,
  dismissed: { ...tracking.dismissed, [key]: now },
})

export function restoreSeries(tracking: Tracking, key: string): Tracking {
  const { [key]: _gone, ...rest } = tracking.dismissed ?? {}
  return { ...tracking, dismissed: rest }
}
