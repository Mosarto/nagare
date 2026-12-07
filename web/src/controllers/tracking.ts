import type { Components } from '../components'
import {
  clearHistory,
  continueWatching,
  dismissSeries,
  isFavourite,
  isFinished,
  normalizeTracking,
  progressRatio,
  recordProgress,
  removeFavourite,
  removeFromHistory,
  removeManyFromHistory,
  restoreFavourite,
  restoreHistory,
  restoreSeries,
  resumePosition,
  resumeStart,
  seriesOfEpisode,
  takeFromHistory,
  toggleFavourite as toggleFavouriteIn,
} from '../logic/tracking'
import type { Favourite, MediaRef, RemovedHistory, Tracking } from '../models/tracking'

type Needs = Pick<Components, 'storage' | 'clock'>

export const getTracking = (components: Pick<Components, 'storage'>): Tracking =>
  normalizeTracking(components.storage.read('tracking'))

function update(change: (tracking: Tracking, now: number) => Tracking, components: Needs): Tracking {
  const next = change(getTracking(components), components.clock.now())
  components.storage.write('tracking', next)
  return next
}

export const saveProgress = (
  ref: MediaRef,
  positionSec: number,
  durationSec: number,
  components: Needs,
): Tracking =>
  update((tracking, now) => recordProgress(tracking, ref, positionSec, durationSec, now), components)

export const toggleFavourite = (ref: MediaRef, components: Needs): Tracking =>
  update((tracking, now) => toggleFavouriteIn(tracking, ref, now), components)

export const forgetWatched = (id: string, components: Needs): Tracking =>
  update((tracking) => removeFromHistory(tracking, id), components)

export const forgetMany = (ids: readonly string[], components: Needs): Tracking =>
  update((tracking) => removeManyFromHistory(tracking, ids), components)

export const takeWatched = (tracking: Tracking, ids: readonly string[]): RemovedHistory =>
  takeFromHistory(tracking, ids)

export const restoreWatched = (removed: RemovedHistory, components: Needs): Tracking =>
  update((tracking) => restoreHistory(tracking, removed), components)

export const removeSaved = (id: string, components: Needs): Tracking =>
  update((tracking) => removeFavourite(tracking, id), components)

export const restoreSaved = (favourite: Favourite, components: Needs): Tracking =>
  update((tracking) => restoreFavourite(tracking, favourite), components)

export const dismissContinue = (key: string, components: Needs): Tracking =>
  update((tracking, now) => dismissSeries(tracking, key, now), components)

export const restoreContinue = (key: string, components: Needs): Tracking =>
  update((tracking) => restoreSeries(tracking, key), components)

export const clearWatched = (components: Needs): Tracking => update(clearHistory, components)

export const listContinueWatching = (tracking: Tracking) => continueWatching(tracking)

export const checkFavourite = (tracking: Tracking, id: string): boolean => isFavourite(tracking, id)

export const watchedRatio = (tracking: Tracking, id: string): number => progressRatio(tracking.progress[id])

export const resumeSeconds = (tracking: Tracking, id: string): number => resumePosition(tracking.progress[id])

export const resumeFrom = (tracking: Tracking, id: string, durationSec: number): number =>
  resumeStart(tracking.progress[id], durationSec)

export const hasWatched = (tracking: Tracking, id: string): boolean => isFinished(tracking.progress[id])

export const rememberedSeries = (tracking: Tracking, id: string): string | null =>
  seriesOfEpisode(tracking, id)

export const getPlayerName = (components: Pick<Components, 'storage'>): string | null =>
  components.storage.read('playerName')

export const rememberPlayerName = (name: string, components: Pick<Components, 'storage'>): void =>
  components.storage.write('playerName', name)
