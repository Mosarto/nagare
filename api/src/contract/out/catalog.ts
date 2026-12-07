export interface CardContract {
  id: string
  title: string | null
  subtitle: string | null
  image: string | null
  tags: string[]
}

export interface HomeContract {
  provider: string
  slides: { id: string; image: string | null }[]
  sections: { title: string; items: CardContract[] }[]
}

export interface SearchContract {
  provider: string
  items: { id: string; name: string; image: string | null; kind: string }[]
}

export interface PageContract {
  provider: string
  page: number
  lastPage: number
  items: CardContract[]
}

export interface EpisodeContract {
  id: string
  title: string | null
  name: string | null
  thumb: string | null
}

export interface TitleContract {
  id: string
  provider: string
  title: string | null
  subtitle: string | null
  cover: string | null
  synopsis: string | null
  info: Record<string, string | null>
  genres: string[]
  seasons: { name: string; episodes: EpisodeContract[] }[]
  players: { id: string; name: string }[]
}
