import type { Card, Home, Page, Title } from '../models/content'
import {
  ContentFormat,
  deshout,
  genreLabel,
  isEpisodeArt,
  parseEpisodeTitle,
  usableName,
} from '../models/text'
import type { Favourite, HistoryEntry, Tracking } from '../models/tracking'
import { episodeCode, locateEpisode, neighbourEpisodes } from './title'
import { isFinished, progressRatio } from './tracking'

export interface ContinueCard {
  key: string
  id: string
  seriesId: string | null
  series: string
  code: string | null
  episode: string | null
  image: string | null
  ratio: number
  remainingSec: number | null
  next: boolean
  watchedAt: number
}

export type KnownTitles = Readonly<Record<string, Title | undefined>>

function storedNames(entry: HistoryEntry) {
  const name = usableName(entry.title)
  const subtitle = usableName(entry.subtitle)
  const ref = name ? parseEpisodeTitle(name) : null
  const series = subtitle ? deshout(subtitle) : (ref?.series ?? name ?? 'Título')
  return {
    series,
    code: ref ? `T${ref.season} E${ref.number}` : null,
    episode: ref ? null : subtitle ? name : null,
  }
}

const nameOf = (entry: HistoryEntry): string | null => usableName(entry.subtitle)?.toLowerCase() ?? null

function seriesLookup(history: readonly HistoryEntry[]): (entry: HistoryEntry) => string | null {
  const byName = new Map<string, string>()
  for (const entry of history) {
    const name = nameOf(entry)
    if (entry.seriesId && name && !byName.has(name)) byName.set(name, entry.seriesId)
  }
  return (entry) => {
    if (entry.seriesId) return entry.seriesId
    const name = nameOf(entry)
    return (name && byName.get(name)) || null
  }
}

export const seriesIdsOf = (history: readonly HistoryEntry[]): string[] => {
  const seriesOf = seriesLookup(history)
  return [...new Set(history.map(seriesOf).filter((id): id is string => id !== null))]
}

export const remainingSeconds = (positionSec: number, durationSec: number): number | null =>
  durationSec > 0 ? Math.max(0, durationSec - positionSec) : null

export function remainingLabel(seconds: number | null): string | null {
  if (seconds === null) return null
  if (seconds < 60) return 'faltam menos de 1 min'
  const minutes = Math.ceil(seconds / 60)
  if (minutes < 60) return `faltam ${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `faltam ${hours} h` : `faltam ${hours} h ${rest} min`
}

function cardFor(
  entry: HistoryEntry,
  key: string,
  seriesId: string | null,
  title: Title | undefined,
  tracking: Tracking,
): ContinueCard | null {
  const stored = storedNames(entry)
  const series = title?.title ?? stored.series
  const progress = tracking.progress[entry.id]
  if (!progress) return null
  const base = { key, seriesId, series, watchedAt: entry.watchedAt }
  if (!isFinished(progress) && progress.positionSec > 0) {
    const place = title ? locateEpisode(title, entry.id) : null
    return {
      ...base,
      id: entry.id,
      code: place ? episodeCode(place) : stored.code,
      episode: place
        ? (place.episode.name ?? place.episode.title)
        : stored.code
          ? null
          : usableName(entry.title),
      image: place?.episode.thumb ?? entry.thumb ?? entry.image,
      ratio: progressRatio(progress),
      remainingSec: remainingSeconds(progress.positionSec, progress.durationSec),
      next: false,
    }
  }
  if (!title) return null
  const following = neighbourEpisodes(title, entry.id).next
  const place = following ? locateEpisode(title, following.id) : null
  if (!following || !place) return null
  const started = tracking.progress[following.id]
  const resuming = started !== undefined && !isFinished(started) && started.positionSec > 0
  return {
    ...base,
    id: following.id,
    code: episodeCode(place),
    episode: following.name ?? following.title,
    image: following.thumb ?? entry.image,
    ratio: resuming ? progressRatio(started) : 0,
    remainingSec: resuming ? remainingSeconds(started.positionSec, started.durationSec) : null,
    next: !resuming,
  }
}

export function continueCards(tracking: Tracking, titles: KnownTitles): ContinueCard[] {
  const seriesOf = seriesLookup(tracking.history)
  const dismissed = tracking.dismissed ?? {}
  const latest = new Map<string, { entry: HistoryEntry; seriesId: string | null }>()
  for (const entry of tracking.history) {
    const seriesId = seriesOf(entry)
    const key = seriesId ?? entry.id
    const current = latest.get(key)
    if (!current || entry.watchedAt > current.entry.watchedAt) latest.set(key, { entry, seriesId })
  }
  const cards: ContinueCard[] = []
  for (const [key, { entry, seriesId }] of latest) {
    if ((dismissed[key] ?? Number.NEGATIVE_INFINITY) >= entry.watchedAt) continue
    const card = cardFor(entry, key, seriesId, seriesId ? titles[seriesId] : undefined, tracking)
    if (card) cards.push(card)
  }
  return cards.sort((a, b) => b.watchedAt - a.watchedAt)
}

export interface HistoryItem {
  entry: HistoryEntry
  seriesId: string | null
  series: string
  code: string | null
  episode: string | null
  image: string | null
  art: 'thumb' | 'cover'
  ratio: number
  finished: boolean
  remainingSec: number | null
}

export function historyItem(entry: HistoryEntry, tracking: Tracking, titles: KnownTitles): HistoryItem {
  const seriesId = seriesLookup(tracking.history)(entry)
  const title = seriesId ? titles[seriesId] : undefined
  const place = title ? locateEpisode(title, entry.id) : null
  const progress = tracking.progress[entry.id]
  const stored = storedNames(entry)
  const finished = isFinished(progress)
  const thumb = place?.episode.thumb ?? entry.thumb ?? (isEpisodeArt(entry.image) ? entry.image : null)
  return {
    entry,
    seriesId,
    series: title?.title ?? stored.series,
    code: place ? episodeCode(place) : stored.code,
    episode: place ? (place.episode.name ?? place.episode.title) : stored.episode,
    image: thumb ?? entry.image,
    art: thumb ? 'thumb' : 'cover',
    ratio: progressRatio(progress),
    finished,
    remainingSec: progress && !finished ? remainingSeconds(progress.positionSec, progress.durationSec) : null,
  }
}

export type DayKind = 'today' | 'yesterday' | 'date'

export interface DayGroup {
  key: string
  kind: DayKind
  sample: number
  entries: HistoryEntry[]
}

const DAY_PARTS = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' })
const MS_PER_DAY = 86_400_000

function localDate(time: number): { year: number; month: number; day: number } {
  const parts = Object.fromEntries(
    DAY_PARTS.formatToParts(time).map((part) => [part.type, Number(part.value)]),
  )
  return { year: parts.year ?? 0, month: parts.month ?? 1, day: parts.day ?? 1 }
}

const dayNumber = (time: number): number => {
  const { year, month, day } = localDate(time)
  return Math.round(Date.UTC(year, month - 1, day) / MS_PER_DAY)
}

export function groupByDay(history: readonly HistoryEntry[], now: number): DayGroup[] {
  const today = dayNumber(now)
  const groups = new Map<number, DayGroup>()
  const ordered = [...history].sort((a, b) => b.watchedAt - a.watchedAt)
  for (const entry of ordered) {
    const day = dayNumber(entry.watchedAt)
    const group = groups.get(day) ?? {
      key: String(day),
      kind: day === today ? 'today' : day === today - 1 ? 'yesterday' : 'date',
      sample: entry.watchedAt,
      entries: [],
    }
    group.entries.push(entry)
    groups.set(day, group)
  }
  return [...groups.values()]
}

export function dayLabel(group: DayGroup, now: number): string {
  if (group.kind === 'today') return 'Hoje'
  if (group.kind === 'yesterday') return 'Ontem'
  const sameYear = localDate(group.sample).year === localDate(now).year
  const text = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(group.sample)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export const clockLabel = (time: number): string =>
  new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(time)

export const FavouriteOrder = { Recent: 'recentes', Alphabetical: 'az' } as const
export type FavouriteOrder = (typeof FavouriteOrder)[keyof typeof FavouriteOrder]

export function sortFavourites(favourites: readonly Favourite[], order: FavouriteOrder): Favourite[] {
  const copy = favourites.map((item) => ({
    ...item,
    title: usableName(item.title),
    subtitle: usableName(item.subtitle) ? genreLabel(deshout(item.subtitle ?? '')) : null,
  }))
  if (order === FavouriteOrder.Recent) return copy.sort((a, b) => b.addedAt - a.addedAt)
  const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true })
  return copy.sort((a, b) => {
    if (a.title === null || b.title === null) return a.title === b.title ? 0 : a.title === null ? 1 : -1
    return collator.compare(a.title, b.title)
  })
}

export function pickRandom<T extends { id: string }>(
  candidates: readonly T[],
  lastId: string | null,
  random: () => number,
): T | null {
  const pool = candidates.filter((item) => item.id !== lastId)
  if (pool.length === 0) return null
  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length))
  return pool[index] ?? null
}

export const SURPRISE_MIN_POOL = 12

export function surpriseCandidates(pages: readonly Page[], home: Home | undefined): Card[] {
  const sections = (home?.sections ?? []).filter(
    (section) => section.format !== ContentFormat.Movie && !/filme|movie/i.test(section.title),
  )
  const cards = [...pages.flatMap((page) => page.items), ...sections.flatMap((section) => section.items)]
  const seen = new Set<string>()
  return cards.filter((card) => {
    if (card.shape !== 'poster' || card.format === ContentFormat.Movie || seen.has(card.id)) return false
    seen.add(card.id)
    return true
  })
}

export function surprisePageNumber(lastPage: number | null, random: () => number): number {
  if (lastPage === null || lastPage < 2) return 1
  return 1 + Math.min(lastPage - 1, Math.floor(random() * lastPage))
}
