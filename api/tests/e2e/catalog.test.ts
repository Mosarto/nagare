import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { fakeOrigin } from '../support/fake-origin'
import { startApi } from '../support/harness'

const fake = fakeOrigin()
const api = startApi({ origin: fake.origin })
let token = ''
beforeAll(async () => {
  token = (await api.signup()).accessToken
})
afterAll(() => api.stop())

const get = (path: string, headers: Record<string, string> = {}) => api.call(path, { token, headers })

describe('catalog routes', () => {
  test('home has slides and sections, every id carries the provider', async () => {
    const res = await get('/v1/home')
    expect(res.status).toBe(200)
    const home = await res.json()
    expect(home.provider).toBe('demo')
    expect(home.slides).toHaveLength(4)
    expect(home.slides[0]).toEqual({
      id: 'demo:lanternfish-harbor',
      image: expect.stringMatching(/^data:image\/svg\+xml,/),
    })
    expect(home.sections.map((section: { title: string }) => section.title)).toEqual([
      'Novidades da temporada',
      'Top 10 séries populares',
      'Filmes',
    ])
    expect(home.sections[2].items.map((card: { id: string }) => card.id)).toEqual([
      'demo:the-last-lighthouse-train',
      'demo:a-song-for-the-quiet-comet',
      'demo:night-bus-to-nowhere',
    ])
  })

  test('search normalizes the query and matches by name', async () => {
    const res = await get('/v1/search?q=%20LANTERN%20%20')
    expect(await res.json()).toEqual({
      provider: 'demo',
      items: [
        {
          id: 'demo:lanternfish-harbor',
          name: 'Lanternfish Harbor',
          image: expect.stringMatching(/^data:image\/svg\+xml,/),
          kind: 'Series',
        },
      ],
    })
    expect(await (await get('/v1/search?q=zzzz')).json()).toEqual({ provider: 'demo', items: [] })
    const movies = await (await get('/v1/search?q=the')).json()
    expect(movies.items.map((item: { kind: string }) => item.kind)).toContain('Movie')
  })

  test('catalog, movies and category, paginated', async () => {
    const series = await (await get('/v1/catalog/animes?page=2')).json()
    expect(series).toMatchObject({ provider: 'demo', page: 2, lastPage: 2 })
    expect(series.items).toHaveLength(3)
    const movies = await (await get('/v1/catalog/movies')).json()
    expect(movies).toMatchObject({ page: 1, lastPage: 1 })
    expect(movies.items).toHaveLength(3)
    const category = await (await get('/v1/categories/aventura')).json()
    expect(category.items.map((card: { id: string }) => card.id)).toContain('demo:ember-courier')
    expect((await get('/v1/catalog/animes?page=9')).status).toBe(404)
  })

  test('details of a series, an episode and a movie', async () => {
    const series = await (await get('/v1/titles/demo:lanternfish-harbor')).json()
    expect(series).toMatchObject({
      id: 'demo:lanternfish-harbor',
      provider: 'demo',
      title: 'Lanternfish Harbor',
      genres: ['Slice of life', 'Fantasy', 'Drama'],
      players: [],
    })
    expect(series.seasons.map((season: { name: string }) => season.name)).toEqual(['Season 1', 'Season 2'])
    expect(series.seasons[0].episodes[1]).toMatchObject({
      id: 'demo:lanternfish-harbor-s1e2',
      title: 'Episode 2',
      name: 'A Net Full of Light',
    })

    const episode = await (await get('/v1/titles/demo:lanternfish-harbor-s1e2')).json()
    expect(episode).toMatchObject({
      title: 'Lanternfish Harbor: A Net Full of Light',
      subtitle: 'Lanternfish Harbor',
      seasons: [],
      players: [{ id: 'demo:lanternfish-harbor-s1e2-player-1', name: 'Player de exemplo' }],
    })

    const movie = await (await get('/v1/titles/demo:night-bus-to-nowhere')).json()
    expect(movie).toMatchObject({ seasons: [], info: { Type: 'Movie', Year: '2024' } })
    expect(movie.players).toHaveLength(1)
  })
})

describe('errors', () => {
  test('an unknown title is 404 with a problem document', async () => {
    const res = await get('/v1/titles/demo:does-not-exist')
    expect(res.status).toBe(404)
    expect((await res.json()).type).toEndWith('#not_found')
  })

  test('keys out of the format of the provider, other providers and unknown genres are 404', async () => {
    expect((await get('/v1/titles/demo:Capitalized')).status).toBe(404)
    expect((await get('/v1/titles/other:lanternfish-harbor')).status).toBe(404)
    expect((await get('/v1/categories/no-such-genre')).status).toBe(404)
    expect(fake.hits('/titles/Capitalized')).toBe(0)
  })

  test('parameter validation is 400', async () => {
    for (const path of [
      '/v1/titles/lanternfish-harbor',
      '/v1/titles/demo:with%20space',
      '/v1/catalog/series',
      '/v1/catalog/animes?page=0',
      '/v1/catalog/animes?page=1.5',
      '/v1/search?q=a',
      '/v1/search',
    ]) {
      expect((await get(path)).status).toBe(400)
    }
    expect((await get('/v1/search?q=%20a%20')).status).toBe(400)
  })

  test('an unreadable answer from the provider is 502', async () => {
    fake.state.replace = (path) => (path.startsWith('/search') ? { status: 200, body: '<html>' } : undefined)
    expect((await get('/v1/search?q=broken')).status).toBe(502)
    fake.state.replace = () => undefined
  })

  test('content is public: no token is needed', async () => {
    expect((await api.call('/v1/home')).status).toBe(200)
    expect((await api.call('/v1/players/demo:night-bus-to-nowhere-player-1')).status).toBe(200)
  })
})

describe('cache', () => {
  test('the second call does not reach the provider', async () => {
    await get('/v1/titles/demo:ember-courier')
    await get('/v1/titles/demo:ember-courier')
    expect(fake.hits('/titles/ember-courier')).toBe(1)
  })

  test('simultaneous requests become a single one at the provider', async () => {
    await Promise.all(Array.from({ length: 5 }, () => get('/v1/catalog/animes?page=7')))
    expect(fake.hits('/catalog/series?page=7')).toBe(1)
  })

  test('expired: answers the old value at once and refreshes in the background', async () => {
    await get('/v1/home')
    const before = fake.hits('/home')
    api.clock.advance(6 * 60_000)
    expect((await get('/v1/home')).status).toBe(200)
    await Bun.sleep(20)
    expect(fake.hits('/home')).toBe(before + 1)
  })

  test('ETag: a client that already has the version gets 304 without a body', async () => {
    const path = '/v1/titles/demo:moss-and-metal'
    const first = await get(path)
    const etag = first.headers.get('etag') as string
    expect(first.headers.get('cache-control')).toStartWith('private, max-age=60')
    const second = await get(path, { 'if-none-match': etag })
    expect(second.status).toBe(304)
    expect(await second.text()).toBe('')
    expect(second.headers.get('etag')).toBe(etag)
    for (const header of [`"other", ${etag}`, etag.slice(2), '*']) {
      expect((await get(path, { 'if-none-match': header })).status).toBe(304)
    }
    expect((await get(path, { 'if-none-match': '"other"' })).status).toBe(200)
  })
})
