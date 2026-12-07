import { describe, expect, test } from 'bun:test'
import {
  type DemoEntryContract,
  parseDemoHome,
  parseDemoListing,
  parseDemoPlayer,
  parseDemoSearch,
  parseDemoTitle,
} from '../../../src/contract/in/demo'

const entry: DemoEntryContract = {
  slug: 'a-b',
  name: 'A B',
  kind: 'series',
  year: 2020,
  score: 8.1,
  genres: [{ slug: 'acao', name: 'Action' }],
  art: { hue: 10, initial: 'A' },
}

describe('tolerant parsing of the origin shape', () => {
  test('a body that is not a JSON object is rejected by every parser', () => {
    for (const body of ['<html>', '[]', 'null', '"text"', '']) {
      expect(parseDemoHome(body)).toBeNull()
      expect(parseDemoListing(body)).toBeNull()
      expect(parseDemoSearch(body)).toBeNull()
      expect(parseDemoTitle(body)).toBeNull()
      expect(parseDemoPlayer(body)).toBeNull()
    }
  })

  test('home keeps what it understands and drops what it does not', () => {
    const body = JSON.stringify({
      featured: [entry, { slug: 'x' }, 'text', { ...entry, kind: 'podcast' }],
      shelves: [{ heading: 'Shelf', entries: [entry] }, { heading: '', entries: [entry] }, 7],
    })
    expect(parseDemoHome(body)).toEqual({
      featured: [entry],
      shelves: [{ heading: 'Shelf', entries: [entry] }],
    })
    expect(parseDemoHome('{}')).toEqual({ featured: [], shelves: [] })
  })

  test('an entry tolerates missing optional fields, bad genres and bad art', () => {
    const loose = {
      slug: 'a',
      name: 'A',
      kind: 'movie',
      year: 'soon',
      score: null,
      genres: [{ slug: 'x' }, null, { slug: 'drama', name: 'Drama' }],
      art: { hue: 'red', initial: 'A' },
    }
    expect(parseDemoSearch(JSON.stringify({ results: [loose] }))).toEqual({
      results: [
        {
          slug: 'a',
          name: 'A',
          kind: 'movie',
          year: null,
          score: null,
          genres: [{ slug: 'drama', name: 'Drama' }],
          art: null,
        },
      ],
    })
  })

  test('the art initial is a single letter, so it can never carry markup', () => {
    const art = (initial: unknown) =>
      parseDemoSearch(JSON.stringify({ results: [{ ...entry, art: { hue: 1, initial } }] }))?.results[0]?.art
    expect(art('Zed')).toEqual({ hue: 1, initial: 'Z' })
    expect(art('<script>')).toBeNull()
    expect(art('')).toBeNull()
    expect(art(7)).toBeNull()
  })

  test('listing needs the page numbers', () => {
    expect(parseDemoListing(JSON.stringify({ page: 2, pageCount: 3, entries: [entry] }))).toEqual({
      page: 2,
      pageCount: 3,
      entries: [entry],
    })
    expect(parseDemoListing(JSON.stringify({ page: 2, entries: [] }))).toBeNull()
    expect(parseDemoListing(JSON.stringify({ pageCount: 2, entries: [] }))).toBeNull()
  })

  test('title needs a valid entry; seasons, episodes and players drop what is incomplete', () => {
    expect(parseDemoTitle(JSON.stringify({ entry: { slug: 'x' } }))).toBeNull()
    expect(parseDemoTitle('{}')).toBeNull()
    const body = JSON.stringify({
      entry,
      series: 'S',
      tagline: '',
      synopsis: 'Text',
      seasons: [
        { number: 1, episodes: [{ slug: 'e1', number: 1, name: 'One' }, { slug: 'e2' }, null] },
        { episodes: [] },
        null,
      ],
      players: [{ id: 'p', label: 'P' }, { id: 'q' }, 3],
    })
    expect(parseDemoTitle(body)).toEqual({
      entry,
      series: 'S',
      tagline: null,
      synopsis: 'Text',
      seasons: [{ number: 1, episodes: [{ slug: 'e1', number: 1, name: 'One' }] }],
      players: [{ id: 'p', label: 'P' }],
    })
    expect(parseDemoTitle(JSON.stringify({ entry }))).toMatchObject({
      seasons: [],
      players: [],
      series: null,
    })
  })

  test('player needs an embed address', () => {
    expect(parseDemoPlayer('{"embed":"/x"}')).toEqual({ embed: '/x' })
    expect(parseDemoPlayer('{"embed":"  "}')).toBeNull()
    expect(parseDemoPlayer('{}')).toBeNull()
  })
})
