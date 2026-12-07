import type { Either } from '../models/either'
import { err, ok } from '../models/either'
import type { PlayerPrefs } from '../models/player-prefs'
import type { Tracking } from '../models/tracking'
import { normalizeHex } from './color'
import { sanitizePrefs } from './player'
import { normalizeTracking } from './tracking'

export const withoutFavourites = (tracking: Tracking): Tracking => ({ ...tracking, favourites: [] })

export const SNAPSHOT_APP = 'nagare'
export const SNAPSHOT_VERSION = 1
export const SNAPSHOT_MAX_CHARS = 5_000_000

export const ImportProblem = {
  Unreadable: 'unreadable',
  Foreign: 'foreign',
  Newer: 'newer',
  Empty: 'empty',
  TooBig: 'too-big',
} as const
export type ImportProblem = (typeof ImportProblem)[keyof typeof ImportProblem]

export interface DeviceSnapshot {
  app: typeof SNAPSHOT_APP
  version: number
  exportedAt: number
  tracking: Tracking | null
  playerPrefs: PlayerPrefs | null
  playerName: string | null
  primaryColor: string | null
  meshPaused: boolean
  shortcutsEnabled: boolean
}

export interface DeviceValues {
  tracking: unknown
  playerPrefs: unknown
  playerName: string | null
  primaryColor: string | null
  meshPaused: boolean
  shortcutsEnabled: boolean
}

export interface ImportSummary {
  history: { now: number; next: number }
  favourites: { now: number; next: number }
  preferences: boolean
  colour: boolean
  shortcuts: boolean
}

export function buildSnapshot(values: DeviceValues, exportedAt: number): DeviceSnapshot {
  return {
    app: SNAPSHOT_APP,
    version: SNAPSHOT_VERSION,
    exportedAt,
    tracking: values.tracking === null ? null : normalizeTracking(values.tracking),
    playerPrefs: values.playerPrefs === null ? null : sanitizePrefs(values.playerPrefs),
    playerName: values.playerName,
    primaryColor: values.primaryColor === null ? null : normalizeHex(values.primaryColor),
    meshPaused: values.meshPaused,
    shortcutsEnabled: values.shortcutsEnabled,
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function parseSnapshot(text: string): Either<DeviceSnapshot, ImportProblem> {
  if (text.length > SNAPSHOT_MAX_CHARS) return err(ImportProblem.TooBig)
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return err(ImportProblem.Unreadable)
  }
  if (!isRecord(raw) || raw.app !== SNAPSHOT_APP) return err(ImportProblem.Foreign)
  if (typeof raw.version !== 'number' || raw.version > SNAPSHOT_VERSION) return err(ImportProblem.Newer)
  const tracking = isRecord(raw.tracking) ? normalizeTracking(raw.tracking) : null
  const playerPrefs = isRecord(raw.playerPrefs) ? sanitizePrefs(raw.playerPrefs) : null
  const playerName = typeof raw.playerName === 'string' && raw.playerName !== '' ? raw.playerName : null
  const primaryColor = typeof raw.primaryColor === 'string' ? normalizeHex(raw.primaryColor) : null
  const meshPaused = raw.meshPaused === true
  const shortcutsEnabled = raw.shortcutsEnabled !== false
  const keys = ['tracking', 'playerPrefs', 'playerName', 'primaryColor', 'meshPaused', 'shortcutsEnabled']
  if (!keys.some((key) => key in raw)) return err(ImportProblem.Empty)
  return ok({
    app: SNAPSHOT_APP,
    version: SNAPSHOT_VERSION,
    exportedAt: typeof raw.exportedAt === 'number' ? raw.exportedAt : 0,
    tracking,
    playerPrefs,
    playerName,
    primaryColor,
    meshPaused,
    shortcutsEnabled,
  })
}

export function summarizeImport(current: Tracking, snapshot: DeviceSnapshot): ImportSummary {
  return {
    history: { now: current.history.length, next: snapshot.tracking?.history.length ?? 0 },
    favourites: { now: current.favourites.length, next: snapshot.tracking?.favourites.length ?? 0 },
    preferences: snapshot.playerPrefs !== null,
    colour: snapshot.primaryColor !== null,
    shortcuts: snapshot.shortcutsEnabled,
  }
}

const DAY_MS = 86_400_000

function civilDay(epochMs: number): string {
  const shifted = Math.floor(epochMs / DAY_MS) + 719_468
  const era = Math.floor(shifted / 146_097)
  const dayOfEra = shifted - era * 146_097
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36_524) -
      Math.floor(dayOfEra / 146_096)) /
      365,
  )
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100))
  const mp = Math.floor((5 * dayOfYear + 2) / 153)
  const day = dayOfYear - Math.floor((153 * mp + 2) / 5) + 1
  const month = mp < 10 ? mp + 3 : mp - 9
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

const MINUTE_MS = 60_000

export const snapshotFilename = (exportedAt: number, minutesWestOfUtc = 0): string =>
  `nagare-dados-${civilDay(exportedAt - minutesWestOfUtc * MINUTE_MS)}.json`
