import type { Audio, ContentFormat, EpisodeRef } from './text'

export const CatalogKind = { Anime: 'animes', Movie: 'movies' } as const
export type CatalogKind = (typeof CatalogKind)[keyof typeof CatalogKind]

export type CardShape = 'poster' | 'wide'

export interface Card {
  id: string
  shape: CardShape
  title: string | null
  subtitle: string | null
  image: string | null
  tags: string[]
  audio?: Audio | null
  format?: ContentFormat | null
  quality?: string | null
  score?: string | null
}

export interface Slide {
  id: string
  title: string | null
  subtitle: string | null
  image: string | null
}

export interface Section {
  title: string
  caption?: string | null
  ranking?: number | null
  format?: ContentFormat | null
  items: Card[]
}

export interface Home {
  provider: string
  slides: Slide[]
  sections: Section[]
}

export interface SearchHit {
  id: string
  name: string
  image: string | null
  kind: string
  title?: string
  audio?: Audio | null
  format?: ContentFormat | null
}

export interface SearchResult {
  provider: string
  items: SearchHit[]
}

export interface Page {
  provider: string
  page: number
  lastPage: number
  items: Card[]
}

export interface Episode {
  id: string
  title: string | null
  name: string | null
  thumb: string | null
}

export interface Season {
  name: string
  episodes: Episode[]
}

export interface PlayerRef {
  id: string
  name: string
}

export interface Title {
  id: string
  provider: string
  title: string | null
  subtitle: string | null
  cover: string | null
  synopsis: string | null
  info: Record<string, string | null>
  genres: string[]
  seasons: Season[]
  players: PlayerRef[]
  episode?: EpisodeRef | null
}

export type Player =
  | { type: 'direct'; streamUrl: string; expiresInSec: number }
  | { type: 'iframe'; iframeUrl: string }

export const TitleKind = { Series: 'series', Playable: 'playable' } as const
export type TitleKind = (typeof TitleKind)[keyof typeof TitleKind]
