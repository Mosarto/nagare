import { expect, test } from 'bun:test'
import {
  clearCatalogCache,
  clearFavourites,
  clearPlayerPrefs,
  clearWatchHistory,
} from '../../src/controllers/device-data'
import { normalizeTracking } from '../../src/logic/tracking'
import { DEFAULT_PLAYER_PREFS } from '../../src/models/player-prefs'
import type { Tracking } from '../../src/models/tracking'
import { memoryStorage } from '../support/fakes'

const ref = { title: 't', subtitle: null, image: null }
const FULL: Tracking = {
  progress: { a: { id: 'a', positionSec: 5, durationSec: 100, updatedAt: 1 } },
  history: [{ id: 'a', watchedAt: 1, ...ref }],
  favourites: [{ id: 'b', addedAt: 1, ...ref }],
}

test('clearing the history keeps the favourites and drops the progress', () => {
  const storage = memoryStorage({ tracking: FULL })
  const next = clearWatchHistory({ storage })
  expect(next).toEqual({ progress: {}, history: [], favourites: FULL.favourites })
  expect(storage.read('tracking')).toEqual(next)
})

test('clearing the favourites keeps the history and the progress', () => {
  const storage = memoryStorage({ tracking: FULL })
  expect(clearFavourites({ storage })).toEqual({ ...FULL, favourites: [] })
})

test('clearing with nothing stored writes an empty tracking', () => {
  const storage = memoryStorage()
  expect(clearFavourites({ storage })).toEqual({ progress: {}, history: [], favourites: [] })
})

test('clearing the player preferences removes the stored value and returns the defaults', () => {
  const storage = memoryStorage({
    playerPrefs: { volume: 0.2, muted: true, speed: 2, theatre: true, autoplayNext: false },
  })
  expect(clearPlayerPrefs({ storage })).toEqual(DEFAULT_PLAYER_PREFS)
  expect(storage.read('playerPrefs')).toBeNull()
})

test('clearing the player preferences turns single-key shortcuts back on', () => {
  const storage = memoryStorage({ shortcutsEnabled: false })
  clearPlayerPrefs({ storage })
  expect(storage.read('shortcutsEnabled')).toBeNull()
})

test('export then import into an empty device restores the same stored values', async () => {
  const { applyDeviceImport, exportDeviceData, planDeviceImport } = await import(
    '../../src/controllers/device-data'
  )
  const source = memoryStorage({
    tracking: FULL,
    playerPrefs: { volume: 0.3, muted: true, speed: 2, theatre: true, autoplayNext: false },
    playerName: 'HLS',
    primaryColor: '#e11d48',
    meshPaused: true,
    shortcutsEnabled: false,
    signedInHint: true,
    recentSearches: ['kitewind'],
  })
  const file = exportDeviceData({ storage: source, clock: { now: () => 1_700_000_000_000 } })
  expect(file.filename).toBe('nagare-dados-2023-11-14.json')
  const target = memoryStorage()
  const plan = planDeviceImport(file.json, { storage: target })
  expect(plan.ok).toBe(true)
  if (!plan.ok) return
  applyDeviceImport(plan.value.snapshot, { storage: target })
  expect(target.read('tracking')).toEqual(normalizeTracking(FULL))
  expect(target.read('playerPrefs')).toEqual(source.read('playerPrefs'))
  expect(target.read('playerName')).toBe('HLS')
  expect(target.read('shortcutsEnabled')).toBe(false)
  expect(target.read('signedInHint')).toBeNull()
  expect(target.read('recentSearches')).toBeNull()
})

test('importing a file with no preferences removes the stored ones', async () => {
  const { applyDeviceImport, exportDeviceData, planDeviceImport } = await import(
    '../../src/controllers/device-data'
  )
  const clock = { now: () => 1 }
  const file = exportDeviceData({ storage: memoryStorage({ tracking: FULL }), clock })
  const target = memoryStorage({ playerPrefs: DEFAULT_PLAYER_PREFS, playerName: 'x' })
  const plan = planDeviceImport(file.json, { storage: target })
  if (!plan.ok) throw new Error('plan failed')
  applyDeviceImport(plan.value.snapshot, { storage: target })
  expect(target.read('playerPrefs')).toBeNull()
  expect(target.read('playerName')).toBeNull()
})

test('clearing the history also drops the dismissed continue-watching marks but keeps the favourites', () => {
  const storage = memoryStorage({ tracking: { ...FULL, dismissed: { a: 5 } } })
  expect(clearWatchHistory({ storage })).toEqual({ progress: {}, history: [], favourites: FULL.favourites })
})

test('clearing the favourites keeps the dismissed marks', () => {
  const storage = memoryStorage({ tracking: { ...FULL, dismissed: { a: 5 } } })
  expect(clearFavourites({ storage }).dismissed).toEqual({ a: 5 })
})

test('clearing the catalog cache forgets the series map and nothing else', () => {
  const storage = memoryStorage({ seriesMap: { kitewind: 's1' }, tracking: FULL, playerName: 'HLS' })
  clearCatalogCache({ storage })
  expect(storage.read('seriesMap')).toBeNull()
  expect(storage.read('tracking')).toEqual(FULL)
  expect(storage.read('playerName')).toBe('HLS')
})

test('the export carries dismissed marks and never the caches or the sign-in hint', async () => {
  const { exportDeviceData } = await import('../../src/controllers/device-data')
  const storage = memoryStorage({
    tracking: { ...FULL, dismissed: { a: 5 } },
    seriesMap: { kitewind: 's1' },
    recentSearches: ['x'],
    signedInHint: true,
  })
  const parsed = JSON.parse(exportDeviceData({ storage, clock: { now: () => 1 } }).json)
  expect(parsed.tracking.dismissed).toEqual({ a: 5 })
  expect(Object.keys(parsed).sort()).toEqual([
    'app',
    'exportedAt',
    'meshPaused',
    'playerName',
    'playerPrefs',
    'primaryColor',
    'shortcutsEnabled',
    'tracking',
    'version',
  ])
})
