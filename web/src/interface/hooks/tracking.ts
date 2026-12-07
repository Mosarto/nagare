import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  checkFavourite,
  clearWatched,
  dismissContinue,
  forgetMany,
  forgetWatched,
  getPlayerName,
  getTracking,
  hasWatched,
  listContinueWatching,
  rememberedSeries,
  rememberPlayerName,
  removeSaved,
  restoreContinue,
  restoreSaved,
  restoreWatched,
  resumeFrom,
  resumeSeconds,
  saveProgress,
  takeWatched,
  toggleFavourite,
  watchedRatio,
} from '../../controllers/tracking'
import type { Favourite, MediaRef, RemovedHistory, Tracking } from '../../models/tracking'
import { useComponents } from '../context'

const TRACKING_KEY = ['tracking'] as const

export function useTracking() {
  const components = useComponents()
  return useQuery({
    queryKey: TRACKING_KEY,
    queryFn: () => getTracking(components),
    initialData: () => getTracking(components),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  }).data
}

function useChange<Input>(run: (input: Input, components: ReturnType<typeof useComponents>) => Tracking) {
  const components = useComponents()
  const client = useQueryClient()
  return (input: Input) => client.setQueryData(TRACKING_KEY, run(input, components))
}

export const useSaveProgress = () =>
  useChange((input: { ref: MediaRef; positionSec: number; durationSec: number }, components) =>
    saveProgress(input.ref, input.positionSec, input.durationSec, components),
  )
export const useToggleFavourite = () =>
  useChange((ref: MediaRef, components) => toggleFavourite(ref, components))
export const useForgetWatched = () => useChange((id: string, components) => forgetWatched(id, components))
export const useForgetMany = () =>
  useChange((ids: readonly string[], components) => forgetMany(ids, components))
export const useRestoreWatched = () =>
  useChange((removed: RemovedHistory, components) => restoreWatched(removed, components))
export const useRemoveSaved = () => useChange((id: string, components) => removeSaved(id, components))
export const useRestoreSaved = () =>
  useChange((favourite: Favourite, components) => restoreSaved(favourite, components))
export const useDismissContinue = () =>
  useChange((key: string, components) => dismissContinue(key, components))
export const useRestoreContinue = () =>
  useChange((key: string, components) => restoreContinue(key, components))
export const useClearWatched = () => useChange((_: undefined, components) => clearWatched(components))

export function usePlayerName() {
  const components = useComponents()
  return {
    stored: () => getPlayerName(components),
    remember: (name: string) => rememberPlayerName(name, components),
  }
}

export {
  checkFavourite,
  hasWatched,
  listContinueWatching,
  rememberedSeries,
  resumeFrom,
  resumeSeconds,
  takeWatched,
  watchedRatio,
}
