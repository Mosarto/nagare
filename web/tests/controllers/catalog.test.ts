import { describe, expect, test } from 'bun:test'
import {
  getCatalogPage,
  getCategoryPage,
  getHome,
  getSearchResult,
  getTitle,
} from '../../src/controllers/catalog'
import { listPages } from '../../src/controllers/pagination'
import { openPlayer } from '../../src/controllers/player'
import { describeTitle, findNeighbours } from '../../src/controllers/title'
import { CatalogKind, type Title } from '../../src/models/content'
import { ok } from '../../src/models/either'
import { FailureKind } from '../../src/models/failure'
import { fakeComponents, fakeContent } from '../support/fakes'

describe('catalog controllers', () => {
  test('the search is normalized before it reaches the gateway', async () => {
    const queries: string[] = []
    const content = fakeContent({
      search: async (query) => {
        queries.push(query)
        return ok({ provider: 'p', items: [] })
      },
    })
    await getSearchResult('  tide   caller ', fakeComponents({ content }))
    expect(queries).toEqual(['tide caller'])
  })

  test('a query that is too short is invalid and never reaches the gateway', async () => {
    const queries: string[] = []
    const content = fakeContent({
      search: async (query) => {
        queries.push(query)
        return ok({ provider: 'p', items: [] })
      },
    })
    expect(await getSearchResult(' a ', fakeComponents({ content }))).toMatchObject({
      ok: false,
      error: { kind: FailureKind.Invalid },
    })
    expect(queries).toEqual([])
  })

  test('listings, title and player pass the ids and pages through untouched', async () => {
    const seen: unknown[] = []
    const note = <T>(entry: unknown, value: T): T => {
      seen.push(entry)
      return value
    }
    const page = { provider: 'p', page: 1, lastPage: 1, items: [] }
    const content = fakeContent({
      home: async () => note('home', ok({ provider: 'p', slides: [], sections: [] })),
      catalogPage: async (kind, n) => note([kind, n], ok(page)),
      categoryPage: async (slug, n) => note([slug, n], ok(page)),
      title: async (id) => note(id, ok({} as Title)),
      player: async (id) => note(id, ok({ type: 'iframe', iframeUrl: 'u' })),
    })
    const components = fakeComponents({ content })
    await getHome(components)
    await getCatalogPage(CatalogKind.Movie, 2, components)
    await getCategoryPage('acao', 3, components)
    await getTitle('demo:x', components)
    await openPlayer('demo:9', components)
    expect(seen).toEqual(['home', ['movies', 2], ['acao', 3], 'demo:x', 'demo:9'])
  })

  test('failures come back as values', async () => {
    expect(await getHome(fakeComponents())).toMatchObject({
      ok: false,
      error: { kind: FailureKind.NotFound },
    })
  })

  test('pagination helpers and title views delegate to the logic', () => {
    expect(listPages(1, 2)).toEqual([1, 2])
    const title: Title = {
      id: 't',
      provider: 'p',
      title: null,
      subtitle: null,
      cover: null,
      synopsis: null,
      info: {},
      genres: [],
      seasons: [
        {
          name: 'S',
          episodes: [
            { id: 'e1', title: null, name: null, thumb: null },
            { id: 'e2', title: null, name: null, thumb: null },
          ],
        },
      ],
      players: [],
    }
    expect(describeTitle(title)).toMatchObject({ kind: 'series', playable: false, first: { id: 'e1' } })
    expect(findNeighbours(title, 'e1').next?.id).toBe('e2')
  })
})
