import { describe, expect, test } from 'bun:test'
import { clearRecentSearches, listRecentSearches, rememberSearch } from '../../src/controllers/search'
import { memoryStorage } from '../support/fakes'

describe('recent searches', () => {
  test('are remembered on the device, newest first, and can be cleared', () => {
    const storage = memoryStorage()
    expect(listRecentSearches({ storage })).toEqual([])
    rememberSearch('kitewind', { storage })
    expect(rememberSearch('cinderwake', { storage })).toEqual(['cinderwake', 'kitewind'])
    expect(listRecentSearches({ storage })).toEqual(['cinderwake', 'kitewind'])
    expect(clearRecentSearches({ storage })).toEqual([])
    expect(listRecentSearches({ storage })).toEqual([])
  })
  test('survive damaged storage', () => {
    const storage = memoryStorage({ recentSearches: 'oops' as never })
    expect(listRecentSearches({ storage })).toEqual([])
  })
})
