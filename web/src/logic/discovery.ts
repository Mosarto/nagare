import type { Card, Home, Page, SearchResult } from '../models/content'
import { ContentFormat } from '../models/text'

export const markFormat = (page: Page, format: ContentFormat): Page => ({
  ...page,
  items: page.items.map((card) => ({ ...card, format: card.format ?? format })),
})

export function similarCards(home: Home | undefined, exclude: ReadonlySet<string>, count: number): Card[] {
  const seen = new Set(exclude)
  const picked: Card[] = []
  for (const section of home?.sections ?? []) {
    if (section.format === ContentFormat.Movie) continue
    for (const card of section.items) {
      if (picked.length >= count) return picked
      if (card.shape !== 'poster' || card.format === ContentFormat.Movie || seen.has(card.id)) continue
      seen.add(card.id)
      picked.push(card)
    }
  }
  return picked
}

export interface Knowledge {
  home?: Home
  pages: readonly Page[]
  searches: readonly SearchResult[]
}

export interface KnownMovie {
  title: string | null
  image: string | null
}

export function findMovie(id: string, known: Knowledge): KnownMovie | null {
  const cards = [
    ...(known.home?.sections.flatMap((section) => section.items) ?? []),
    ...known.pages.flatMap((page) => page.items),
  ]
  const card = cards.find((item) => item.id === id && item.format === ContentFormat.Movie)
  if (card) return { title: card.title, image: card.image }
  const hit = known.searches
    .flatMap((result) => result.items)
    .find((item) => item.id === id && item.format === ContentFormat.Movie)
  return hit ? { title: hit.title ?? hit.name, image: hit.image } : null
}

export const knownMovie = (id: string, known: Knowledge): boolean => findMovie(id, known) !== null
