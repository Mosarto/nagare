import { describe, expect, test } from 'bun:test'
import {
  audioOfTag,
  deshout,
  episodeHeading,
  episodeName,
  formatOf,
  genreLabel,
  parseEpisodeCaption,
  parseEpisodeTitle,
  qualityText,
  restoreAccents,
  scoreText,
  seasonName,
  sectionLabel,
  splitAudio,
} from '../../src/models/text'

describe('section labels', () => {
  test('a ranked section becomes a clean title, a caption and a ranking', () => {
    expect(sectionLabel('Em Alta - Top 5 ultimos 3 dias')).toEqual({
      title: 'Em alta',
      caption: 'Top 5 dos últimos 3 dias',
      ranking: 5,
    })
    expect(sectionLabel('Top 10 da semana')).toMatchObject({ title: 'Top 10', ranking: 10 })
  })
  test('ordinary sections keep their own casing and only gain accents', () => {
    expect(sectionLabel('Novos episódios')).toEqual({
      title: 'Novos episódios',
      caption: null,
      ranking: null,
    })
    expect(sectionLabel('Novos episodios').title).toBe('Novos episódios')
    expect(sectionLabel('Mais assistidos').title).toBe('Mais assistidos')
    expect(sectionLabel('Filmes Mais Recentes').title).toBe('Filmes mais recentes')
  })
})

describe('accents and labels', () => {
  test('known words regain their accents and keep their case', () => {
    expect(restoreAccents('ultimos EPISODIOS Acao')).toBe('últimos EPISÓDIOS Ação')
  })
  test('genres use one vocabulary', () => {
    expect(genreLabel('Comedia')).toBe('Comédia')
    expect(genreLabel(' Sci-Fi ')).toBe('Sci-fi')
    expect(genreLabel('Shōnen')).toBe('Shōnen')
  })
  test('shouting is lowered only when the whole text is upper case', () => {
    expect(deshout('CINDERWAKE')).toBe('Cinderwake')
    expect(deshout('TIDE CALLER')).toBe('Tide Caller')
    expect(deshout('Sora Guild no ITEM')).toBe('Sora Guild no ITEM')
    expect(deshout('NG')).toBe('NG')
  })
})

describe('audio, ordinals and episodes', () => {
  test('the audio suffix leaves the title', () => {
    expect(splitAudio('Harbor Wardens (Dublado)')).toEqual({ title: 'Harbor Wardens', audio: 'dub' })
    expect(splitAudio('Kitewind (legendado)  ')).toEqual({ title: 'Kitewind', audio: 'sub' })
    expect(splitAudio('Harbor Wardens')).toEqual({ title: 'Harbor Wardens', audio: null })
    expect(audioOfTag('Dublado')).toBe('dub')
    expect(audioOfTag('HD')).toBeNull()
  })
  test('season and episode ordinals are feminine and numbered', () => {
    expect(seasonName('1º Temporada')).toBe('1ª temporada')
    expect(seasonName('2ª Temporada')).toBe('2ª temporada')
    expect(seasonName('Temporada 3')).toBe('3ª temporada')
    expect(seasonName('Especiais')).toBe('Especiais')
    expect(episodeName('9º Episódio')).toBe('Episódio 9')
    expect(episodeName('Final')).toBe('Final')
  })
  test('an episode title splits into series, season and number', () => {
    const ref = parseEpisodeTitle('Cinderwake | Temporada 1 - Episódio 2')
    expect(ref).toEqual({ series: 'Cinderwake', season: 1, number: 2 })
    expect(episodeHeading(ref as never)).toBe('Cinderwake · Temporada 1 · Episódio 2')
    expect(parseEpisodeTitle('Cinderwake')).toBeNull()
    expect(parseEpisodeCaption('2º Temporada | 9º Episódio')).toEqual({ season: 2, number: 9 })
    expect(parseEpisodeCaption('Drama')).toBeNull()
  })
})

describe('tags and formats', () => {
  test('score, quality and format', () => {
    expect(scoreText('7.327')).toBe('7.3')
    expect(scoreText('10')).toBe('10')
    expect(scoreText('HD')).toBeNull()
    expect(qualityText('FULLHD')).toBe('Full HD')
    expect(qualityText('02 Dez')).toBeNull()
    expect(formatOf('Filme')).toBe('movie')
    expect(formatOf('Filmes mais recentes')).toBe('movie')
    expect(formatOf('Anime')).toBe('series')
    expect(formatOf('OVA')).toBeNull()
    expect(formatOf('Movies')).toBe('movie')
    expect(formatOf('Movie')).toBe('movie')
    expect(formatOf('Series')).toBe('series')
    expect(formatOf('Popular series')).toBeNull()
    expect(formatOf('Best films')).toBe('movie')
  })
})
