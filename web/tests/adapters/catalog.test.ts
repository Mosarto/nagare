import { describe, expect, test } from 'bun:test'
import { contractToHome, contractToPage, contractToSearch, contractToTitle } from '../../src/adapters/catalog'
import { contractToPlayer } from '../../src/adapters/player'
import { contractToSession, credentialsToBody } from '../../src/adapters/user'

const card = (id: string, image: string | null, title: string | null = ' Name ') => ({
  id,
  title,
  subtitle: ' ',
  image,
  tags: ['HD'],
})

describe('catalog adapters', () => {
  test('home slides borrow the title from the card with the same id and cards get their shape', () => {
    const home = contractToHome({
      provider: 'demo',
      slides: [
        { id: 'p:a', image: null },
        { id: 'p:none', image: 'https://x/slide.webp' },
      ],
      sections: [
        {
          title: 'New',
          items: [card('p:a', 'https://x/public/upload/episode/a.jpg'), card('p:b', 'https://x/cover/b.jpg')],
        },
      ],
    })
    expect(home.slides[0]).toEqual({
      id: 'p:a',
      title: 'Name',
      subtitle: null,
      image: 'https://x/public/upload/episode/a.jpg',
    })
    expect(home.slides[1]).toEqual({
      id: 'p:none',
      title: null,
      subtitle: null,
      image: 'https://x/slide.webp',
    })
    expect(home.sections[0]?.items.map((item) => item.shape)).toEqual(['wide', 'poster'])
  })

  test('a card without an image is a poster and blank text becomes null', () => {
    const page = contractToPage({ provider: 'p', page: 2, lastPage: 0, items: [card('p:c', null, '  ')] })
    expect(page.items[0]).toMatchObject({ shape: 'poster', title: null, subtitle: null })
    expect(page.lastPage).toBe(1)
  })

  test('search hits keep the raw name and kind and add the clean title, audio and format', () => {
    const result = contractToSearch({
      provider: 'p',
      items: [
        { id: 'p:a', name: 'A', image: null, kind: 'Anime' },
        { id: 'p:b', name: 'B (Dublado)', image: null, kind: 'Filme' },
      ],
    })
    expect(result.items[0]).toEqual({
      id: 'p:a',
      name: 'A',
      image: null,
      kind: 'Anime',
      title: 'A',
      audio: null,
      format: 'series',
    })
    expect(result.items[1]).toMatchObject({ name: 'B (Dublado)', title: 'B', audio: 'dub', format: 'movie' })
  })

  test('a title keeps seasons, episodes and players and trims blank text', () => {
    const title = contractToTitle({
      id: 'p:t',
      provider: 'p',
      title: 'T',
      subtitle: '',
      cover: null,
      synopsis: ' text ',
      info: { Score: '8' },
      genres: ['Ação'],
      seasons: [{ name: 'S1', episodes: [{ id: 'p:e', title: '1', name: ' ', thumb: null }] }],
      players: [{ id: 'p:1', name: 'HD' }],
    })
    expect(title.subtitle).toBeNull()
    expect(title.synopsis).toBe('text')
    expect(title.seasons[0]?.episodes[0]).toEqual({ id: 'p:e', title: '1', name: null, thumb: null })
    expect(title.players).toEqual([{ id: 'p:1', name: 'HD' }])
  })
})

describe('player and user adapters', () => {
  test('both player types are translated', () => {
    expect(contractToPlayer({ type: 'direct', streamUrl: '/v1/stream/x?t=1', expiresIn: 60 })).toEqual({
      type: 'direct',
      streamUrl: '/v1/stream/x?t=1',
      expiresInSec: 60,
    })
    expect(contractToPlayer({ type: 'iframe', iframeUrl: 'https://embed' })).toEqual({
      type: 'iframe',
      iframeUrl: 'https://embed',
    })
  })

  test('a session keeps the user and the token apart', () => {
    expect(
      contractToSession({
        user: { id: 'u', email: 'a@b.co', createdAt: 5 },
        accessToken: 'tok',
        expiresIn: 900,
      }),
    ).toEqual({ user: { id: 'u', email: 'a@b.co', createdAt: 5 }, accessToken: 'tok', expiresInSec: 900 })
  })

  test('credentials go out with exactly two fields', () => {
    expect(credentialsToBody({ email: 'a@b.co', password: 'secret123', ...{ extra: 1 } } as never)).toEqual({
      email: 'a@b.co',
      password: 'secret123',
    })
  })

  test('real home data is normalized at the boundary', () => {
    const home = contractToHome({
      provider: 'demo',
      slides: [],
      sections: [
        {
          title: 'Novos episódios',
          items: [
            {
              id: 'p:e',
              title: 'Kasumi no Tower (Dublado)',
              subtitle: '2º Temporada | 9º Episódio',
              image: 'https://x/upload/episode/a.webp',
              tags: ['02 Dez', 'Dublado'],
            },
          ],
        },
        {
          title: 'Em Alta - Top 5 ultimos 3 dias',
          items: [
            {
              id: 'p:t',
              title: 'Cinderwake (Dublado)',
              subtitle: 'Super Poder',
              image: null,
              tags: ['FULLHD', '8.35'],
            },
          ],
        },
        {
          title: 'Filmes mais recentes',
          items: [{ id: 'p:m', title: 'Pyrelight', subtitle: 'Sci-Fi', image: null, tags: ['HD', '7.075'] }],
        },
      ],
    })
    expect(home.sections[0]?.items[0]).toMatchObject({
      title: 'Kasumi no Tower',
      subtitle: 'Temporada 2 · Episódio 9',
      audio: 'dub',
      tags: ['02 Dez'],
      quality: null,
    })
    expect(home.sections[1]).toMatchObject({
      title: 'Em alta',
      caption: 'Top 5 dos últimos 3 dias',
      ranking: 5,
    })
    expect(home.sections[1]?.items[0]).toMatchObject({
      title: 'Cinderwake',
      audio: 'dub',
      quality: 'Full HD',
      score: '8.4',
      tags: ['Full HD'],
    })
    expect(home.sections[2]?.format).toBe('movie')
    expect(home.sections[2]?.items[0]).toMatchObject({ format: 'movie', subtitle: 'Sci-fi' })
  })

  test('an episode title is split and the season, episode and shouted names are tidied', () => {
    const title = contractToTitle({
      id: 'p:ep',
      provider: 'p',
      title: 'Cinderwake | Temporada 1 - Episódio 2',
      subtitle: 'CINDERWAKE',
      cover: null,
      synopsis: null,
      info: {},
      genres: ['Acao'],
      seasons: [
        {
          name: '1º Temporada',
          episodes: [{ id: 'p:1', title: '1º Episódio', name: 'PEDRAS FUNDAMENTAIS', thumb: null }],
        },
      ],
      players: [],
    })
    expect(title).toMatchObject({
      title: 'Cinderwake · Temporada 1 · Episódio 2',
      subtitle: 'Cinderwake',
      genres: ['Ação'],
      episode: { series: 'Cinderwake', season: 1, number: 2 },
    })
    expect(title.seasons[0]?.name).toBe('1ª temporada')
    expect(title.seasons[0]?.episodes[0]).toMatchObject({ title: 'Episódio 1', name: 'Pedras Fundamentais' })
  })
})

describe('blank titles at the boundary', () => {
  const blank = '   '

  test('a blank name never becomes a title, a card name or a search name', () => {
    const title = contractToTitle({
      id: 'p:t',
      provider: 'p',
      title: blank,
      subtitle: blank,
      cover: 'https://x/c.jpg',
      synopsis: null,
      info: {},
      genres: [],
      seasons: [],
      players: [],
    })
    expect(title.title).toBeNull()
    expect(title.subtitle).toBeNull()
    expect(title.episode).toBeNull()
    const page = contractToPage({ provider: 'p', page: 1, lastPage: 1, items: [card('p:a', null, blank)] })
    expect(page.items[0]?.title).toBeNull()
    const found = contractToSearch({
      provider: 'p',
      items: [{ id: 'p:a', name: blank, image: null, kind: 'Anime' }],
    })
    expect(found.items[0]?.name).toBe('Título')
  })
})
