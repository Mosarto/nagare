import { describe, expect, test } from 'bun:test'
import {
  clearHistory,
  continueWatching,
  isFavourite,
  isFinished,
  progressRatio,
  recordProgress,
  removeFavourite,
  removeFromHistory,
  removeManyFromHistory,
  restoreFavourite,
  restoreHistory,
  resumePosition,
  takeFromHistory,
  toggleFavourite,
} from '../../src/logic/tracking'
import { EMPTY_TRACKING, HISTORY_LIMIT, type MediaRef } from '../../src/models/tracking'

const ref = (id: string): MediaRef => ({ id, title: id, subtitle: null, image: null })

describe('tracking', () => {
  test('recording progress stores it and puts the item first in the history', () => {
    const first = recordProgress(EMPTY_TRACKING, ref('a'), 30, 100, 1)
    const second = recordProgress(first, ref('b'), 10, 100, 2)
    const again = recordProgress(second, ref('a'), 50, 100, 3)
    expect(again.history.map((entry) => entry.id)).toEqual(['a', 'b'])
    expect(again.progress.a?.positionSec).toBe(50)
    expect(again.history[0]?.watchedAt).toBe(3)
  })

  test('the history keeps only the newest entries', () => {
    let tracking = EMPTY_TRACKING
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) tracking = recordProgress(tracking, ref(`t${i}`), 1, 10, i)
    expect(tracking.history).toHaveLength(HISTORY_LIMIT)
    expect(tracking.history[0]?.id).toBe(`t${HISTORY_LIMIT + 4}`)
  })

  test('negative positions are clamped to zero', () => {
    const tracking = recordProgress(EMPTY_TRACKING, ref('a'), -5, -1, 1)
    expect(tracking.progress.a).toMatchObject({ positionSec: 0, durationSec: 0 })
  })

  test('progress ratio is zero without a duration and never above one', () => {
    expect(progressRatio(undefined)).toBe(0)
    expect(progressRatio({ id: 'a', positionSec: 5, durationSec: 0, updatedAt: 0 })).toBe(0)
    expect(progressRatio({ id: 'a', positionSec: 500, durationSec: 100, updatedAt: 0 })).toBe(1)
  })

  test('an item is finished near the end and then resumes from the start', () => {
    const nearEnd = { id: 'a', positionSec: 95, durationSec: 100, updatedAt: 0 }
    const middle = { id: 'a', positionSec: 40.9, durationSec: 100, updatedAt: 0 }
    expect(isFinished(nearEnd)).toBe(true)
    expect(isFinished(middle)).toBe(false)
    expect(resumePosition(nearEnd)).toBe(0)
    expect(resumePosition(middle)).toBe(40)
    expect(resumePosition(undefined)).toBe(0)
  })

  test('continue watching lists only started and unfinished items', () => {
    let tracking = recordProgress(EMPTY_TRACKING, ref('done'), 99, 100, 1)
    tracking = recordProgress(tracking, ref('half'), 50, 100, 2)
    tracking = recordProgress(tracking, ref('zero'), 0, 100, 3)
    expect(continueWatching(tracking).map((entry) => entry.id)).toEqual(['half'])
  })

  test('toggling a favourite adds it first and removes it on the second call', () => {
    const added = toggleFavourite(toggleFavourite(EMPTY_TRACKING, ref('a'), 1), ref('b'), 2)
    expect(added.favourites.map((favourite) => favourite.id)).toEqual(['b', 'a'])
    expect(isFavourite(added, 'a')).toBe(true)
    const removed = toggleFavourite(added, ref('a'), 3)
    expect(isFavourite(removed, 'a')).toBe(false)
  })

  test('forgetting an item drops its history and progress, and clearing drops everything', () => {
    const tracking = recordProgress(recordProgress(EMPTY_TRACKING, ref('a'), 5, 10, 1), ref('b'), 5, 10, 2)
    const forgotten = removeFromHistory(tracking, 'a')
    expect(forgotten.history.map((entry) => entry.id)).toEqual(['b'])
    expect(Object.keys(forgotten.progress)).toEqual(['b'])
    expect(clearHistory(tracking)).toEqual(EMPTY_TRACKING)
  })
})

describe('removing and restoring', () => {
  const base = recordProgress(recordProgress(EMPTY_TRACKING, ref('a'), 30, 100, 1), ref('b'), 10, 100, 2)

  test('several entries leave together and come back in their place', () => {
    const removed = takeFromHistory(base, ['a', 'b'])
    const gone = removeManyFromHistory(base, ['a', 'b'])
    expect(gone.history).toEqual([])
    expect(gone.progress).toEqual({})
    const back = restoreHistory(gone, removed)
    expect(back.history.map((entry) => entry.id)).toEqual(['b', 'a'])
    expect(back.progress.a?.positionSec).toBe(30)
  })

  test('restoring does not duplicate or overwrite what was watched meanwhile', () => {
    const removed = takeFromHistory(base, ['a'])
    const meanwhile = recordProgress(removeManyFromHistory(base, ['a']), ref('a'), 90, 100, 5)
    const back = restoreHistory(meanwhile, removed)
    expect(back.history.filter((entry) => entry.id === 'a')).toHaveLength(1)
    expect(back.progress.a?.positionSec).toBe(90)
  })

  test('a removed favourite returns with its original date and position', () => {
    let tracking = toggleFavourite(toggleFavourite(EMPTY_TRACKING, ref('a'), 1), ref('b'), 2)
    const first = tracking.favourites[1]
    tracking = removeFavourite(tracking, 'a')
    expect(tracking.favourites.map((item) => item.id)).toEqual(['b'])
    if (first) tracking = restoreFavourite(tracking, first)
    expect(tracking.favourites.map((item) => [item.id, item.addedAt])).toEqual([
      ['b', 2],
      ['a', 1],
    ])
  })
})
