import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  applyDeviceImport,
  clearCatalogCache,
  clearFavourites,
  clearPlayerPrefs,
  clearWatchHistory,
  type DeviceSnapshot,
  exportDeviceData,
  type ImportPlan,
  planDeviceImport,
} from '../../controllers/device-data'
import { getPlayerPrefs } from '../../controllers/player-prefs'
import { clearRecentSearches, listRecentSearches } from '../../controllers/search'
import { getShortcutsEnabled } from '../../controllers/shortcut-prefs'
import { useComponents } from '../context'

const TRACKING_KEY = ['tracking'] as const
const PLAYER_PREFS_KEY = ['playerPrefs'] as const
const SHORTCUTS_KEY = ['shortcutsEnabled'] as const
const RECENT_KEY = ['recentSearches'] as const
const CATALOG_KEY = ['content'] as const
const SERIES_OF_KEY = ['series-of'] as const

export type { ImportPlan }

export const RECENT_SEARCHES_CLEARED = 'nagare:recent-searches-cleared'

export function useRecentSearchCount(): number {
  const components = useComponents()
  const { data } = useQuery({
    queryKey: RECENT_KEY,
    queryFn: () => listRecentSearches(components),
    initialData: () => listRecentSearches(components),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  })
  return data.length
}

export function useDeviceData() {
  const components = useComponents()
  const client = useQueryClient()
  return {
    clearHistory: () => client.setQueryData(TRACKING_KEY, clearWatchHistory(components)),
    clearFavourites: () => client.setQueryData(TRACKING_KEY, clearFavourites(components)),
    clearCatalog: () => {
      clearCatalogCache(components)
      client.removeQueries({ queryKey: CATALOG_KEY })
      client.removeQueries({ queryKey: SERIES_OF_KEY })
    },
    clearPlayerPrefs: () => {
      client.setQueryData(PLAYER_PREFS_KEY, clearPlayerPrefs(components))
      client.setQueryData(SHORTCUTS_KEY, getShortcutsEnabled(components))
    },
    exportFile: () => {
      const { filename, json } = exportDeviceData(components)
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      return filename
    },
    planImport: (text: string) => planDeviceImport(text, components),
    applyImport: (snapshot: DeviceSnapshot) => {
      client.setQueryData(TRACKING_KEY, applyDeviceImport(snapshot, components))
      client.setQueryData(PLAYER_PREFS_KEY, getPlayerPrefs(components))
      client.setQueryData(SHORTCUTS_KEY, getShortcutsEnabled(components))
    },
    clearRecentSearches: () => {
      client.setQueryData(RECENT_KEY, clearRecentSearches(components))
      window.dispatchEvent(new Event(RECENT_SEARCHES_CLEARED))
    },
  }
}
