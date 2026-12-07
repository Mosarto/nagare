import { describe, expect, test } from 'bun:test'
import {
  checkFavourite,
  clearWatched,
  dismissContinue,
  forgetMany,
  forgetWatched,
  getPlayerName,
  getTracking,
  listContinueWatching,
  rememberedSeries,
  rememberPlayerName,
  removeSaved,
  restoreContinue,
  restoreSaved,
  restoreWatched,
  resumeSeconds,
  saveProgress,
  takeWatched,
  toggleFavourite,
  watchedRatio,
} from '../../src/controllers/tracking'
import { EMPTY_TRACKING } from '../../src/models/tracking'
import { fakeComponents, memoryStorage } from '../support/fakes'

const ref = { id: 'e1', title: 'Ep 1', subtitle: 'Show', image: null }

describe('tracking controllers', () => {
  test('an empty device has empty tracking', () => {
    expect(getTracking(fakeComponents())).toEqual(EMPTY_TRACKING)
  })

  test('progress is stamped with the clock and persisted on the device', () => {
    const storage = memoryStorage()
    const components = fakeComponents({ storage }, 5000)
    const tracking = saveProgress(ref, 20, 100, components)
    expect(tracking.progress.e1?.updatedAt).toBe(5000)
    expect(storage.read('tracking')).toEqual(tracking)
    expect(watchedRatio(tracking, 'e1')).toBe(0.2)
    expect(resumeSeconds(tracking, 'e1')).toBe(20)
    expect(listContinueWatching(tracking).map((entry) => entry.id)).toEqual(['e1'])
  })

  test('favourites toggle and forgetting or clearing the history updates the stored state', () => {
    const storage = memoryStorage()
    const components = fakeComponents({ storage })
    expect(checkFavourite(toggleFavourite(ref, components), 'e1')).toBe(true)
    expect(checkFavourite(toggleFavourite(ref, components), 'e1')).toBe(false)
    saveProgress(ref, 5, 10, components)
    expect(forgetWatched('e1', components).history).toEqual([])
    saveProgress(ref, 5, 10, components)
    expect(clearWatched(components)).toEqual(EMPTY_TRACKING)
  })

  test('the series is saved with the progress and recovered for a deep link', () => {
    const components = fakeComponents()
    const tracking = saveProgress({ ...ref, seriesId: 'show:1' }, 20, 100, components)
    expect(rememberedSeries(tracking, 'e1')).toBe('show:1')
    expect(rememberedSeries(tracking, 'other')).toBeNull()
  })

  test('entries stored before the series was recorded still load', () => {
    const old = { progress: {}, history: [{ ...ref, watchedAt: 1 }], favourites: [] }
    const storage = memoryStorage({ tracking: old })
    const tracking = getTracking(fakeComponents({ storage }))
    expect(rememberedSeries(tracking, 'e1')).toBeNull()
    expect(saveProgress(ref, 5, 10, fakeComponents({ storage })).history[0]?.id).toBe('e1')
  })

  test('the chosen player name is kept on the device', () => {
    const components = fakeComponents()
    expect(getPlayerName(components)).toBeNull()
    rememberPlayerName('FullHD / HLS', components)
    expect(getPlayerName(components)).toBe('FullHD / HLS')
  })
})

describe('tracking stored before the dismiss and timestamp changes', () => {
  test('old shapes load, and dismissing and restoring a series is stored', () => {
    const storage = memoryStorage({
      tracking: {
        progress: {},
        history: [{ id: 'e1', title: 'Ep 1', subtitle: 'Show', image: null }],
        favourites: [],
      } as never,
    })
    const components = fakeComponents({ storage }, 9000)
    expect(getTracking(components).history[0]?.watchedAt).toBe(0)
    expect(dismissContinue('show', components).dismissed).toEqual({ show: 9000 })
    expect(restoreContinue('show', components).dismissed).toEqual({})
  })

  test('forgetting many entries can be undone from the removed snapshot', () => {
    const components = fakeComponents({ storage: memoryStorage() })
    saveProgress(ref, 20, 100, components)
    const removed = takeWatched(getTracking(components), ['e1'])
    expect(forgetMany(['e1'], components).history).toEqual([])
    expect(restoreWatched(removed, components).history.map((entry) => entry.id)).toEqual(['e1'])
    const saved = toggleFavourite(ref, components).favourites[0]
    expect(removeSaved('e1', components).favourites).toEqual([])
    if (saved) expect(restoreSaved(saved, components).favourites).toHaveLength(1)
  })
})
