import { categoryLabel } from './category'

export interface Genre {
  slug: string
  label: string
  featured: boolean
}

export const EDITORIAL_GENRES: readonly string[] = ['acao', 'comedia', 'fantasia', 'aventura']

export const VERIFIED_GENRES: readonly string[] = [
  'acao',
  'aventura',
  'comedia',
  'drama',
  'fantasia',
  'romance',
  'sci-fi',
  'slice-of-life',
  'misterio',
  'sobrenatural',
  'esporte',
]

export const GENRES: readonly Genre[] = VERIFIED_GENRES.map((slug) => ({
  slug,
  label: categoryLabel(slug),
  featured: EDITORIAL_GENRES.includes(slug),
}))

const EDITORIAL_FIRST: readonly Genre[] = [
  ...EDITORIAL_GENRES.flatMap((slug) => GENRES.filter((genre) => genre.slug === slug)),
  ...GENRES.filter((genre) => !genre.featured),
]

export const featuredGenres = (count: number): readonly Genre[] => EDITORIAL_FIRST.slice(0, count)
export const isGenre = (slug: string): boolean => VERIFIED_GENRES.includes(slug)
