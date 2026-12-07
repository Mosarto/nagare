import type {
  CardContract,
  HomeContract,
  PageContract,
  SearchContract,
  TitleContract,
} from '../contract/out/catalog'
import {
  type Card,
  CatalogKind,
  type ContentRef,
  type ContentRefInput,
  type Home,
  type Page,
  type SearchHit,
  type Sourced,
  type Title,
} from '../models/content'

export function contentRefToContract(ref: ContentRef): string {
  return `${ref.provider}:${ref.key}`
}

export function contractToContentRef(id: string): ContentRefInput {
  const cut = id.indexOf(':')
  return { provider: id.slice(0, cut), key: id.slice(cut + 1) }
}

export function contractToCatalogKind(kind: string): CatalogKind {
  return kind === CatalogKind.Movie ? CatalogKind.Movie : CatalogKind.Anime
}

function cardToContract(card: Card): CardContract {
  return {
    id: contentRefToContract(card.ref),
    title: card.title,
    subtitle: card.subtitle,
    image: card.image,
    tags: card.tags,
  }
}

export function homeToContract({ provider, value }: Sourced<Home>): HomeContract {
  return {
    provider,
    slides: value.slides.map((slide) => ({ id: contentRefToContract(slide.ref), image: slide.image })),
    sections: value.sections.map((section) => ({
      title: section.title,
      items: section.items.map(cardToContract),
    })),
  }
}

export function searchHitsToContract({ provider, value }: Sourced<SearchHit[]>): SearchContract {
  return {
    provider,
    items: value.map((hit) => ({
      id: contentRefToContract(hit.ref),
      name: hit.name,
      image: hit.image,
      kind: hit.kind,
    })),
  }
}

export function pageToContract({ provider, value }: Sourced<Page<Card>>): PageContract {
  return { provider, page: value.page, lastPage: value.lastPage, items: value.items.map(cardToContract) }
}

export function titleToContract({ provider, value }: Sourced<Title>): TitleContract {
  return {
    id: contentRefToContract(value.ref),
    provider,
    title: value.title,
    subtitle: value.subtitle,
    cover: value.cover,
    synopsis: value.synopsis,
    info: value.info,
    genres: value.genres,
    seasons: value.seasons.map((season) => ({
      name: season.name,
      episodes: season.episodes.map((episode) => ({
        id: contentRefToContract(episode.ref),
        title: episode.title,
        name: episode.name,
        thumb: episode.thumb,
      })),
    })),
    players: value.players.map((player) => ({ id: contentRefToContract(player.ref), name: player.name })),
  }
}
