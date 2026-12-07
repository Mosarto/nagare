import type { Provider } from './provider'

export interface ContentRef {
  provider: Provider
  key: string
}

export interface ContentRefInput {
  provider: string
  key: string
}

export interface Card {
  ref: ContentRef
  title: string | null
  subtitle: string | null
  image: string | null
  tags: string[]
}

export interface Slide {
  ref: ContentRef
  image: string | null
}

export interface Section {
  title: string
  items: Card[]
}

export interface Home {
  slides: Slide[]
  sections: Section[]
}

export interface SearchHit {
  ref: ContentRef
  name: string
  image: string | null
  kind: string
}

export interface Page<T> {
  page: number
  lastPage: number
  items: T[]
}

export interface Episode {
  ref: ContentRef
  title: string | null
  name: string | null
  thumb: string | null
}

export interface Season {
  name: string
  episodes: Episode[]
}

export interface PlayerOption {
  ref: ContentRef
  name: string
}

export interface Title {
  ref: ContentRef
  title: string | null
  subtitle: string | null
  cover: string | null
  synopsis: string | null
  info: Record<string, string | null>
  genres: string[]
  seasons: Season[]
  players: PlayerOption[]
}

export const CatalogKind = { Anime: 'animes', Movie: 'movies' } as const
export type CatalogKind = (typeof CatalogKind)[keyof typeof CatalogKind]

export interface CatalogPageQuery {
  kind: CatalogKind
  page: number
}

export interface CategoryPageQuery {
  category: string
  page: number
}

export interface Sourced<T> {
  provider: Provider
  value: T
}
