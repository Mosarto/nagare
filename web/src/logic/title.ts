import { type Episode, type Title, TitleKind } from '../models/content'
import type { Tracking } from '../models/tracking'
import { isFinished } from './tracking'

export const RANGE_SIZE = 50

export interface EpisodeRange {
  start: number
  end: number
}

export interface EpisodePlace {
  seasonIndex: number
  index: number
  episode: Episode
}

export interface ContinueTarget {
  place: EpisodePlace
  resuming: boolean
}

export const titleKind = (title: Title): TitleKind =>
  title.seasons.length > 0 ? TitleKind.Series : TitleKind.Playable

export const allEpisodes = (title: Title): Episode[] => title.seasons.flatMap((season) => season.episodes)

export const firstEpisode = (title: Title): Episode | null => allEpisodes(title)[0] ?? null

export function neighbourEpisodes(
  title: Title,
  id: string,
): { previous: Episode | null; next: Episode | null } {
  const episodes = allEpisodes(title)
  const index = episodes.findIndex((episode) => episode.id === id)
  if (index < 0) return { previous: null, next: null }
  return { previous: episodes[index - 1] ?? null, next: episodes[index + 1] ?? null }
}

export const hasPlayers = (title: Title): boolean => title.players.length > 0

export function episodeRanges(total: number, size = RANGE_SIZE): EpisodeRange[] {
  const ranges: EpisodeRange[] = []
  for (let start = 0; start < total; start += size) ranges.push({ start, end: Math.min(total, start + size) })
  return ranges
}

export const rangeIndexOf = (index: number, size = RANGE_SIZE): number =>
  Math.floor(Math.max(0, index) / size)

export const rangeLabel = (range: EpisodeRange): string =>
  range.end - range.start === 1 ? `${range.start + 1}` : `${range.start + 1} a ${range.end}`

export function locateEpisode(title: Title, id: string): EpisodePlace | null {
  for (const [seasonIndex, season] of title.seasons.entries()) {
    const index = season.episodes.findIndex((episode) => episode.id === id)
    const episode = season.episodes[index]
    if (episode) return { seasonIndex, index, episode }
  }
  return null
}

export function continueTarget(title: Title, tracking: Tracking): ContinueTarget | null {
  const episodes = allEpisodes(title)
  if (title.seasons.length === 0) return null
  const known = new Set(episodes.map((episode) => episode.id))
  const last = tracking.history.find((entry) => known.has(entry.id))
  if (!last) return null
  if (!isFinished(tracking.progress[last.id])) {
    const place = locateEpisode(title, last.id)
    return place ? { place, resuming: true } : null
  }
  const next = neighbourEpisodes(title, last.id).next
  const place = next ? locateEpisode(title, next.id) : null
  return place ? { place, resuming: false } : null
}

export const episodeCode = (place: EpisodePlace): string => `T${place.seasonIndex + 1} E${place.index + 1}`
