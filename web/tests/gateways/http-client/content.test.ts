import { describe, expect, test } from 'bun:test'
import { createHttpClient } from '../../../src/gateways/http-client/client'
import { createContentGateway } from '../../../src/gateways/http-client/content'
import { CatalogKind } from '../../../src/models/content'
import { fakeFetch, json, problem } from '../../support/fake-fetch'

const setup = (replies: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(replies)
  return { fake, content: createContentGateway(createHttpClient({ fetch: fake.send, now: () => 0 })) }
}

describe('content gateway', () => {
  test('each use case asks the contract route with relative URLs and encoded ids', async () => {
    const { fake, content } = setup((request) =>
      json(
        request.url.startsWith('/v1/search')
          ? { provider: 'p', items: [] }
          : request.url.startsWith('/v1/titles')
            ? {
                id: 'x',
                provider: 'p',
                title: null,
                subtitle: null,
                cover: null,
                synopsis: null,
                info: {},
                genres: [],
                seasons: [],
                players: [],
              }
            : request.url.startsWith('/v1/players')
              ? { type: 'iframe', iframeUrl: 'https://e' }
              : { provider: 'p', slides: [], sections: [], page: 1, lastPage: 1, items: [] },
      ),
    )
    await content.home()
    await content.search('tide caller')
    await content.catalogPage(CatalogKind.Movie, 3)
    await content.categoryPage('acao', 2)
    await content.title('demo:lanternfish-harbor')
    await content.player('demo:lanternfish-harbor-s1e1-player-1')
    expect(fake.calls.map((call) => call.url)).toEqual([
      '/v1/home',
      '/v1/search?q=tide+caller',
      '/v1/catalog/movies?page=3',
      '/v1/categories/acao?page=2',
      '/v1/titles/demo%3Alanternfish-harbor',
      '/v1/players/demo%3Alanternfish-harbor-s1e1-player-1',
    ])
  })

  test('answers are adapted to models and failures pass through', async () => {
    const { content } = setup([
      json({ provider: 'p', page: 1, lastPage: 4, items: [] }),
      problem(404, { requestId: 'r' }),
      json({ type: 'iframe', iframeUrl: 'https://e' }),
    ])
    expect(await content.catalogPage(CatalogKind.Anime, 1)).toEqual({
      ok: true,
      value: { provider: 'p', page: 1, lastPage: 4, items: [] },
    })
    expect(await content.title('x')).toMatchObject({ ok: false, error: { status: 404, requestId: 'r' } })
    expect(await content.player('x')).toEqual({ ok: true, value: { type: 'iframe', iframeUrl: 'https://e' } })
  })
})
