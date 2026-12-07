import { isSearchable, normalizeQuery, SEARCH_MAX, SEARCH_MIN } from './search'

export const SearchStatus = { Empty: 'empty', Short: 'short', Long: 'long', Ready: 'ready' } as const
export type SearchStatus = (typeof SearchStatus)[keyof typeof SearchStatus]

export interface SearchInput {
  text: string
  status: SearchStatus
}

export function describeSearch(raw: string): SearchInput {
  const text = normalizeQuery(raw)
  if (text.length === 0) return { text, status: SearchStatus.Empty }
  if (text.length < SEARCH_MIN) return { text, status: SearchStatus.Short }
  if (text.length > SEARCH_MAX) return { text, status: SearchStatus.Long }
  return { text, status: isSearchable(text) ? SearchStatus.Ready : SearchStatus.Short }
}
