import type { SearchHit, Title } from '../models/content'
import { ContentFormat, formatOf, splitAudio } from '../models/text'
import { foldName, usableName } from './episode-heading'
import { locateEpisode } from './title'

export const SERIES_MAP_LIMIT = 80
export const SERIES_CANDIDATES_MAX = 2

export type SeriesMap = Record<string, string>

export const seriesKey = foldName

export function exactMatches(name: string, hits: readonly SearchHit[]): string[] {
  const wanted = foldName(name)
  if (!wanted) return []
  return hits
    .filter((hit) => formatOf(hit.kind) !== ContentFormat.Movie && foldName(hit.name) === wanted)
    .map((hit) => hit.id)
    .slice(0, SERIES_CANDIDATES_MAX)
}

export function looseMatches(name: string, hits: readonly SearchHit[]): string[] {
  const wanted = foldName(name)
  if (!wanted) return []
  return hits
    .filter(
      (hit) => formatOf(hit.kind) !== ContentFormat.Movie && foldName(splitAudio(hit.name).title) === wanted,
    )
    .map((hit) => hit.id)
}

export function matchingSeries(name: string, hits: readonly SearchHit[]): SearchHit[] {
  const ids = [...new Set([...exactMatches(name, hits), ...looseMatches(name, hits)])]
  return ids
    .slice(0, SERIES_CANDIDATES_MAX)
    .map((id) => hits.find((hit) => hit.id === id))
    .filter((hit): hit is SearchHit => hit !== undefined)
}

const LOWER_WORDS: readonly string[] = ['no', 'wo', 'ni', 'wa', 'ga', 'to', 'de', 'of', 'the']

export const displayName = (name: string): string =>
  name === name.toLowerCase()
    ? name
        .split(' ')
        .map((word, index) =>
          index > 0 && LOWER_WORDS.includes(word) ? word : word.charAt(0).toUpperCase() + word.slice(1),
        )
        .join(' ')
    : name

export function nameFromCover(cover: string | null | undefined): string | null {
  if (cover?.startsWith('data:')) return null
  const file = (cover ?? '').split(/[?#]/)[0]?.split('/').pop() ?? ''
  const name = file
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()
  return /\p{L}{2}/u.test(name) ? name : null
}

export interface NameSources {
  hint: string | null | undefined
  parsed: string | null | undefined
  subtitle: string | null | undefined
  cover: string | null | undefined
}

export function candidateNames(sources: NameSources): string[] {
  const names = [sources.hint, sources.parsed, sources.subtitle, nameFromCover(sources.cover)]
    .map((value) => usableName(value))
    .filter((value): value is string => value !== null)
  return names.filter(
    (name, index) => names.findIndex((other) => foldName(other) === foldName(name)) === index,
  )
}

export const containsEpisode = (title: Title, episodeId: string): boolean =>
  locateEpisode(title, episodeId) !== null

export function rememberSeries(
  map: SeriesMap,
  name: string,
  id: string,
  limit = SERIES_MAP_LIMIT,
): SeriesMap {
  const key = seriesKey(name)
  const { [key]: _dropped, ...rest } = map
  const entries = Object.entries({ ...rest, [key]: id })
  return Object.fromEntries(entries.slice(Math.max(0, entries.length - limit)))
}

export const sanitizeSeriesMap = (raw: unknown): SeriesMap =>
  typeof raw === 'object' && raw !== null
    ? Object.fromEntries(Object.entries(raw).filter(([, value]) => typeof value === 'string'))
    : {}
