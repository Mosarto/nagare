import type { Components } from '../components'
import { SEARCH_MAX, SEARCH_MIN } from '../logic/search'
import { describeSearch, SearchStatus } from '../logic/search-state'
import {
  moveActive,
  type PanelInput,
  PanelKind,
  panelKind,
  pushRecent,
  readRecent,
  SUGGEST_MAX,
  splitMatch,
} from '../logic/search-suggest'

type Needs = Pick<Components, 'storage'>

export const checkSearchInput = describeSearch

export const listRecentSearches = (components: Needs): string[] =>
  readRecent(components.storage.read('recentSearches'))

export function rememberSearch(query: string, components: Needs): string[] {
  const next = pushRecent(listRecentSearches(components), query)
  components.storage.write('recentSearches', next)
  return next
}

export function clearRecentSearches(components: Needs): string[] {
  components.storage.remove('recentSearches')
  return []
}

export type { PanelInput }
export { moveActive, PanelKind, panelKind, SEARCH_MAX, SEARCH_MIN, SearchStatus, SUGGEST_MAX, splitMatch }
