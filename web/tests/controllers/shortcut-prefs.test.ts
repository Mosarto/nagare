import { describe, expect, test } from 'bun:test'
import { getShortcutsEnabled, setShortcutsEnabled } from '../../src/controllers/shortcut-prefs'
import { memoryStorage } from '../support/fakes'

describe('single-key shortcut preference', () => {
  test('is on for an empty device', () => {
    expect(getShortcutsEnabled({ storage: memoryStorage() })).toBe(true)
  })
  test('turning off persists and turning on clears the key', () => {
    const storage = memoryStorage()
    expect(setShortcutsEnabled(false, { storage })).toBe(false)
    expect(getShortcutsEnabled({ storage })).toBe(false)
    setShortcutsEnabled(true, { storage })
    expect(storage.read('shortcutsEnabled')).toBeNull()
    expect(getShortcutsEnabled({ storage })).toBe(true)
  })
  test('garbage in storage keeps shortcuts on', () => {
    expect(getShortcutsEnabled({ storage: memoryStorage({ shortcutsEnabled: 'x' as never }) })).toBe(true)
  })
})
