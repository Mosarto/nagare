import type { Components } from '../components'
import {
  buildSnapshot,
  type DeviceSnapshot,
  ImportProblem,
  type ImportSummary,
  parseSnapshot,
  snapshotFilename,
  summarizeImport,
  withoutFavourites,
} from '../logic/device-data'
import { clearHistory, normalizeTracking } from '../logic/tracking'
import type { Either } from '../models/either'
import { ok } from '../models/either'
import { DEFAULT_PLAYER_PREFS, type PlayerPrefs } from '../models/player-prefs'
import { EMPTY_TRACKING, type Tracking } from '../models/tracking'

export type { DeviceSnapshot, ImportSummary }
export { ImportProblem }

type Needs = Pick<Components, 'storage'>

const current = (components: Needs): Tracking => components.storage.read('tracking') ?? EMPTY_TRACKING

export function clearWatchHistory(components: Needs): Tracking {
  const next = clearHistory(current(components))
  components.storage.write('tracking', next)
  return next
}

export function clearFavourites(components: Needs): Tracking {
  const next = withoutFavourites(current(components))
  components.storage.write('tracking', next)
  return next
}

export function clearPlayerPrefs(components: Needs): PlayerPrefs {
  components.storage.remove('playerPrefs')
  components.storage.remove('shortcutsEnabled')
  return DEFAULT_PLAYER_PREFS
}

export function clearCatalogCache(components: Needs): void {
  components.storage.remove('seriesMap')
}

export interface DeviceExport {
  filename: string
  json: string
}

export function exportDeviceData(components: Pick<Components, 'storage' | 'clock'>): DeviceExport {
  const now = components.clock.now()
  const snapshot = buildSnapshot(
    {
      tracking: components.storage.read('tracking'),
      playerPrefs: components.storage.read('playerPrefs'),
      playerName: components.storage.read('playerName'),
      primaryColor: components.storage.read('primaryColor'),
      meshPaused: components.storage.read('meshPaused') === true,
      shortcutsEnabled: components.storage.read('shortcutsEnabled') !== false,
    },
    now,
  )
  return {
    filename: snapshotFilename(now, new Date(now).getTimezoneOffset()),
    json: JSON.stringify(snapshot, null, 2),
  }
}

export interface ImportPlan {
  snapshot: DeviceSnapshot
  summary: ImportSummary
}

export function planDeviceImport(text: string, components: Needs): Either<ImportPlan, ImportProblem> {
  const parsed = parseSnapshot(text)
  if (!parsed.ok) return parsed
  const now = normalizeTracking(components.storage.read('tracking'))
  return ok({ snapshot: parsed.value, summary: summarizeImport(now, parsed.value) })
}

export function applyDeviceImport(snapshot: DeviceSnapshot, components: Needs): Tracking {
  const tracking = snapshot.tracking ?? EMPTY_TRACKING
  if (snapshot.tracking) components.storage.write('tracking', tracking)
  else components.storage.remove('tracking')
  if (snapshot.playerPrefs) components.storage.write('playerPrefs', snapshot.playerPrefs)
  else components.storage.remove('playerPrefs')
  if (snapshot.playerName) components.storage.write('playerName', snapshot.playerName)
  else components.storage.remove('playerName')
  if (snapshot.shortcutsEnabled) components.storage.remove('shortcutsEnabled')
  else components.storage.write('shortcutsEnabled', false)
  return tracking
}
