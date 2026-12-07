import { describe, expect, test } from 'bun:test'
import {
  buildSnapshot,
  ImportProblem,
  parseSnapshot,
  SNAPSHOT_MAX_CHARS,
  snapshotFilename,
  summarizeImport,
} from '../../src/logic/device-data'
import type { Tracking } from '../../src/models/tracking'

const ref = { title: 't', subtitle: null, image: null }
const TRACKING: Tracking = {
  progress: { a: { id: 'a', positionSec: 5, durationSec: 100, updatedAt: 1 } },
  history: [{ id: 'a', watchedAt: 1, ...ref }],
  favourites: [
    { id: 'b', addedAt: 2, ...ref },
    { id: 'c', addedAt: 3, ...ref },
  ],
}
const VALUES = {
  tracking: TRACKING,
  playerPrefs: { volume: 0.4, muted: false, speed: 1.5, theatre: true, autoplayNext: false },
  playerName: 'HLS',
  primaryColor: '#e11d48',
  meshPaused: true,
  shortcutsEnabled: false,
}

describe('device snapshot', () => {
  test('a snapshot survives a write and a read unchanged', () => {
    const snapshot = buildSnapshot(VALUES, 1_700_000_000_000)
    const back = parseSnapshot(JSON.stringify(snapshot))
    expect(back.ok && back.value).toEqual(snapshot)
  })

  test('an older file without the shortcut preference keeps shortcuts on', () => {
    const back = parseSnapshot(JSON.stringify({ app: 'nagare', version: 1, meshPaused: true }))
    expect(back.ok && back.value.shortcutsEnabled).toBe(true)
  })

  test('absent values stay absent so a round trip adds no key', () => {
    const snapshot = buildSnapshot(
      {
        tracking: null,
        playerPrefs: null,
        playerName: null,
        primaryColor: null,
        meshPaused: false,
        shortcutsEnabled: true,
      },
      1,
    )
    const back = parseSnapshot(JSON.stringify(snapshot))
    expect(back.ok && back.value).toEqual(snapshot)
    expect(snapshot.tracking).toBeNull()
    expect(snapshot.playerPrefs).toBeNull()
  })

  test('the file never carries a token, a session hint or recent searches', () => {
    const text = JSON.stringify(buildSnapshot(VALUES, 1))
    expect(text).not.toMatch(/token|signedIn|recent|password/i)
  })

  test('damaged parts are repaired or dropped, not trusted', () => {
    const text = JSON.stringify({
      app: 'nagare',
      version: 1,
      tracking: { history: [{ id: 'x', title: 7 }, 'junk'], favourites: 'no', progress: { z: 'bad' } },
      playerPrefs: { volume: 9, speed: 99, theatre: 'yes' },
      primaryColor: 'not-a-colour',
      meshPaused: 'true',
    })
    const parsed = parseSnapshot(text)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.value.tracking?.favourites).toEqual([])
    expect(parsed.value.tracking?.progress).not.toHaveProperty('z.positionSec', 'bad')
    expect(parsed.value.playerPrefs).toEqual({
      volume: 1,
      muted: false,
      speed: 1,
      theatre: false,
      autoplayNext: true,
    })
    expect(parsed.value.primaryColor).toBeNull()
    expect(parsed.value.meshPaused).toBe(false)
  })

  test.each([
    ['not json', ImportProblem.Unreadable],
    ['[]', ImportProblem.Foreign],
    ['{"app":"other","version":1}', ImportProblem.Foreign],
    ['{"app":"nagare","version":2,"tracking":null}', ImportProblem.Newer],
    ['{"app":"nagare","version":1}', ImportProblem.Empty],
    ['{"app":"nagare","tracking":null}', ImportProblem.Newer],
  ])('rejects %s', (text, problem) => {
    const parsed = parseSnapshot(text)
    expect(!parsed.ok && parsed.error).toBe(problem)
  })

  test('a file over the size cap is refused before parsing', () => {
    const parsed = parseSnapshot(' '.repeat(SNAPSHOT_MAX_CHARS + 1))
    expect(!parsed.ok && parsed.error).toBe(ImportProblem.TooBig)
  })

  test('the summary compares what is stored with what the file holds', () => {
    const snapshot = buildSnapshot(VALUES, 1)
    expect(summarizeImport({ progress: {}, history: [], favourites: [] }, snapshot)).toEqual({
      history: { now: 0, next: 1 },
      favourites: { now: 0, next: 2 },
      preferences: true,
      colour: true,
      shortcuts: false,
    })
  })

  test('the file name uses the local day, not the UTC one', () => {
    const evening = Date.UTC(2026, 11, 7, 0, 28)
    expect(snapshotFilename(evening)).toBe('nagare-dados-2026-12-07.json')
    expect(snapshotFilename(evening, 180)).toBe('nagare-dados-2026-12-06.json')
    expect(snapshotFilename(Date.UTC(2026, 11, 6, 23, 0), -60)).toBe('nagare-dados-2026-12-07.json')
  })

  test('the file name carries the export day', () => {
    expect(snapshotFilename(Date.UTC(2026, 11, 6, 15))).toBe('nagare-dados-2026-12-06.json')
  })
})

test.each([
  [0, 'nagare-dados-1970-01-01.json'],
  [951_782_400_000, 'nagare-dados-2000-02-29.json'],
  [1_700_000_000_000, 'nagare-dados-2023-11-14.json'],
  [1_796_572_800_000, 'nagare-dados-2026-12-06.json'],
])('the file name for %d', (ms, name) => {
  expect(snapshotFilename(ms)).toBe(name)
})
