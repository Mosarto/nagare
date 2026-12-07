import { isSearchable, normalizeQuery } from './search'
import { SearchStatus } from './search-state'

export const RECENT_MAX = 5
export const SUGGEST_MAX = 7

export const PanelKind = {
  Closed: 'closed',
  Recent: 'recent',
  Hint: 'hint',
  Loading: 'loading',
  Empty: 'empty',
  Problem: 'problem',
  Items: 'items',
} as const
export type PanelKind = (typeof PanelKind)[keyof typeof PanelKind]

export type QueryPhase = 'pending' | 'error' | 'success'

export interface PanelInput {
  open: boolean
  status: SearchStatus
  phase: QueryPhase
  count: number
  recent: number
}

export function panelKind(input: PanelInput): PanelKind {
  if (!input.open) return PanelKind.Closed
  if (input.status === SearchStatus.Empty) return input.recent > 0 ? PanelKind.Recent : PanelKind.Closed
  if (input.status === SearchStatus.Short) return PanelKind.Hint
  if (input.status === SearchStatus.Long) return PanelKind.Closed
  if (input.phase === 'pending') return PanelKind.Loading
  if (input.phase === 'error') return PanelKind.Problem
  return input.count === 0 ? PanelKind.Empty : PanelKind.Items
}

export interface Fragment {
  text: string
  match: boolean
}

const fold = (text: string): string =>
  text
    .split('')
    .map((unit) => unit.normalize('NFD').charAt(0).toLowerCase())
    .join('')

export function splitMatch(text: string, query: string): Fragment[] {
  const needle = fold(normalizeQuery(query))
  const at = needle ? fold(text).indexOf(needle) : -1
  if (at < 0) return [{ text, match: false }]
  const end = at + needle.length
  return [
    { text: text.slice(0, at), match: false },
    { text: text.slice(at, end), match: true },
    { text: text.slice(end), match: false },
  ].filter((fragment) => fragment.text.length > 0)
}

export function moveActive(active: number, count: number, direction: 'down' | 'up'): number {
  if (count <= 0) return -1
  if (direction === 'down') return (active + 1) % count
  return active <= 0 ? count - 1 : active - 1
}

export function readRecent(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map(normalizeQuery)
    .filter(isSearchable)
    .slice(0, RECENT_MAX)
}

export function pushRecent(list: readonly string[], query: string): string[] {
  const text = normalizeQuery(query)
  if (!isSearchable(text)) return [...list]
  const key = text.toLowerCase()
  return [text, ...list.filter((item) => item.toLowerCase() !== key)].slice(0, RECENT_MAX)
}
