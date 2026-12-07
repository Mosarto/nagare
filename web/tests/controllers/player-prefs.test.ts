import { describe, expect, test } from 'bun:test'
import { getPlayerPrefs, updatePlayerPrefs } from '../../src/controllers/player-prefs'
import { memoryStorage } from '../support/fakes'

describe('player preferences', () => {
  test('reads defaults from an empty device', () => {
    expect(getPlayerPrefs({ storage: memoryStorage() })).toMatchObject({ volume: 1, autoplayNext: true })
  })
  test('persists a patch and keeps the rest', () => {
    const storage = memoryStorage()
    updatePlayerPrefs({ speed: 1.5, theatre: true }, { storage })
    const next = updatePlayerPrefs({ volume: 0.3 }, { storage })
    expect(next).toEqual({ volume: 0.3, muted: false, speed: 1.5, theatre: true, autoplayNext: true })
    expect(getPlayerPrefs({ storage })).toEqual(next)
  })
  test('rejects an invalid value instead of storing it', () => {
    const storage = memoryStorage()
    expect(updatePlayerPrefs({ speed: 9 }, { storage }).speed).toBe(1)
    expect(updatePlayerPrefs({ volume: -2 }, { storage }).volume).toBe(0)
  })
  test('recovers from garbage in storage', () => {
    const storage = memoryStorage({ playerPrefs: 'x' as never })
    expect(getPlayerPrefs({ storage }).autoplayNext).toBe(true)
  })
})
