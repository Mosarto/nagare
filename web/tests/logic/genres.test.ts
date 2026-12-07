import { describe, expect, test } from 'bun:test'
import { featuredGenres, GENRES, isGenre, VERIFIED_GENRES } from '../../src/logic/genres'

describe('genres', () => {
  test('every verified slug has a display name and appears once', () => {
    expect(new Set(VERIFIED_GENRES).size).toBe(VERIFIED_GENRES.length)
    for (const genre of GENRES) expect(genre.label).toMatch(/^[A-ZÀ-Ú]/)
    expect(GENRES.find((genre) => genre.slug === 'sci-fi')?.label).toBe('Sci-fi')
    expect(GENRES.find((genre) => genre.slug === 'slice-of-life')?.label).toBe('Slice of life')
  })
  test('slugs the API answered with 404 are not offered', () => {
    for (const slug of ['esportes', 'shounen', 'isekai']) expect(isGenre(slug)).toBe(false)
    expect(isGenre('acao')).toBe(true)
    expect(featuredGenres(5).map((genre) => genre.slug)).toEqual([
      'acao',
      'comedia',
      'fantasia',
      'aventura',
      'drama',
    ])
  })
})
