import { describe, expect, test } from 'bun:test'
import { findMovie, knownMovie, markFormat, similarCards } from '../../src/logic/discovery'
import type { Card, Home } from '../../src/models/content'

const card = (id: string, extra: Partial<Card> = {}): Card => ({
  id,
  shape: 'poster',
  title: id,
  subtitle: null,
  image: null,
  tags: [],
  ...extra,
})

const home: Home = {
  provider: 'p',
  slides: [],
  sections: [
    { title: 'Filmes', format: 'movie', items: [card('m1', { format: 'movie' })] },
    {
      title: 'Top',
      items: [card('a'), card('b'), card('w', { shape: 'wide' }), card('m2', { format: 'movie' })],
    },
    { title: 'Mais', items: [card('a'), card('c')] },
  ],
}

describe('discovery', () => {
  test('a page gets the format of the catalog it came from, without overriding', () => {
    const page = markFormat(
      { provider: 'p', page: 1, lastPage: 1, items: [card('x'), card('y', { format: 'series' })] },
      'movie',
    )
    expect(page.items.map((item) => item.format)).toEqual(['movie', 'series'])
  })
  test('suggestions skip movies, wide cards, repeats and excluded ids', () => {
    expect(similarCards(home, new Set(['b']), 10).map((item) => item.id)).toEqual(['a', 'c'])
    expect(similarCards(home, new Set(), 1)).toHaveLength(1)
    expect(similarCards(undefined, new Set(), 3)).toEqual([])
  })
  test('a movie is recognised from cards and search hits already loaded', () => {
    expect(knownMovie('m1', { home, pages: [], searches: [] })).toBe(true)
    expect(knownMovie('a', { home, pages: [], searches: [] })).toBe(false)
    expect(
      knownMovie('z', {
        pages: [],
        searches: [
          { provider: 'p', items: [{ id: 'z', name: 'Z', image: null, kind: 'Filme', format: 'movie' }] },
        ],
      }),
    ).toBe(true)
  })
  test('a known movie gives back the name and cover seen in a listing', () => {
    const found = findMovie('z', {
      pages: [],
      searches: [
        { provider: 'p', items: [{ id: 'z', name: 'Zed', image: 'z.jpg', kind: 'Filme', format: 'movie' }] },
      ],
    })
    expect(found).toEqual({ title: 'Zed', image: 'z.jpg' })
    expect(findMovie('nope', { pages: [], searches: [] })).toBeNull()
  })
})
