import { useState } from 'react'
import { findEpisode, rangeOfIndex, splitEpisodes } from '../../../controllers/title'
import type { Episode, Season, Title } from '../../../models/content'

interface Pick {
  key: string
  season: number
  range: number
}

export interface EpisodeView {
  season: number
  range: number
  ranges: ReturnType<typeof splitEpisodes>
  visible: { episode: Episode; number: number }[]
  total: number
  pickSeason: (index: number) => void
  pickRange: (index: number) => void
}

export function useEpisodeView(seasons: Season[], anchorSeason: number, anchorIndex: number): EpisodeView {
  const key = `${anchorSeason}:${anchorIndex}`
  const [picked, setPicked] = useState<Pick | null>(null)
  const active = picked?.key === key ? picked : null
  const season = Math.min(Math.max(0, active?.season ?? anchorSeason), Math.max(0, seasons.length - 1))
  const episodes = seasons[season]?.episodes ?? []
  const ranges = splitEpisodes(episodes.length)
  const wanted = active ? active.range : season === anchorSeason ? rangeOfIndex(anchorIndex) : 0
  const range = Math.min(wanted, Math.max(0, ranges.length - 1))
  const bounds = ranges[range] ?? { start: 0, end: 0 }
  const visible = episodes
    .slice(bounds.start, bounds.end)
    .map((episode, offset) => ({ episode, number: bounds.start + offset + 1 }))

  return {
    season,
    range,
    ranges,
    visible,
    total: episodes.length,
    pickSeason: (index) =>
      setPicked({ key, season: index, range: index === anchorSeason ? rangeOfIndex(anchorIndex) : 0 }),
    pickRange: (index) => setPicked({ key, season, range: index }),
  }
}

export function anchorOf(title: Title | null, id: string | null) {
  const place = title && id ? findEpisode(title, id) : null
  return { season: place?.seasonIndex ?? 0, index: place?.index ?? 0 }
}
