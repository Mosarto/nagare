import { GENRE_LABELS, slugOf } from '../models/text'

export function categoryLabel(slug: string): string {
  const key = slug.trim().toLowerCase()
  const known = GENRE_LABELS[key] ?? GENRE_LABELS[slugOf(key)]
  if (known) return known
  const words = key.replace(/[-_]+/g, ' ').trim()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : ''
}
