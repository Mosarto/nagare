import { describe, expect, test } from 'bun:test'
import { nextCameFrom, placeOf, Section, subNavOf } from '../../src/logic/nav'
import { TitleKind } from '../../src/models/content'

describe('placeOf', () => {
  test('exact pages', () => {
    expect(placeOf('/', null, null)).toEqual({ section: Section.Home, exact: true })
    expect(placeOf('/filmes', null, null)).toEqual({ section: Section.Movies, exact: true })
    expect(placeOf('/busca', null, null)).toEqual({ section: Section.Search, exact: true })
    expect(placeOf('/criar-conta', null, null)).toEqual({ section: Section.Account, exact: true })
  })
  test('a category belongs to Animes', () => {
    expect(placeOf('/categoria/acao', null, null)).toEqual({ section: Section.Animes, exact: false })
  })
  test('a title belongs to the section of its kind', () => {
    expect(placeOf('/titulo/x', TitleKind.Series, Section.Movies).section).toBe(Section.Animes)
    expect(placeOf('/assistir/x', TitleKind.Playable, Section.Animes).section).toBe(Section.Movies)
    expect(placeOf('/titulo/x', TitleKind.Series, null).exact).toBe(false)
  })
  test('an unknown kind falls back to where the visitor came from, then Animes', () => {
    expect(placeOf('/titulo/x', null, Section.Movies).section).toBe(Section.Movies)
    expect(placeOf('/titulo/x', null, Section.Home).section).toBe(Section.Animes)
    expect(placeOf('/assistir/x', null, null).section).toBe(Section.Animes)
  })
  test('unknown paths light nothing', () => {
    expect(placeOf('/nada', null, null)).toEqual({ section: null, exact: false })
  })
})

describe('nextCameFrom', () => {
  test('remembers only the catalog sections', () => {
    expect(nextCameFrom(null, placeOf('/filmes', null, null))).toBe(Section.Movies)
    expect(nextCameFrom(Section.Movies, placeOf('/', null, null))).toBe(Section.Movies)
    expect(nextCameFrom(Section.Movies, placeOf('/categoria/acao', null, null))).toBe(Section.Animes)
  })
})

describe('library and genres routes', () => {
  test('library pages light the Biblioteca item and genres sit inside Animes', () => {
    expect(placeOf('/minha-lista', null, null)).toEqual({ section: Section.Library, exact: true })
    expect(placeOf('/historico', null, null)).toEqual({ section: Section.Library, exact: true })
    expect(placeOf('/generos', null, null)).toEqual({ section: Section.Animes, exact: false })
  })
  test('sub navigation follows the section and marks the current tab', () => {
    expect(subNavOf('/')).toBeNull()
    expect(subNavOf('/filmes')).toBeNull()
    expect(subNavOf('/animes')?.items.map((item) => item.current)).toEqual(['page', null])
    expect(subNavOf('/generos')?.items.map((item) => item.current)).toEqual([null, 'page'])
    expect(subNavOf('/categoria/acao')?.items.map((item) => item.current)).toEqual([null, 'true'])
    expect(subNavOf('/historico')?.items.map((item) => item.current)).toEqual([null, 'page'])
    expect(subNavOf('/minha-lista')?.label).toBe('Biblioteca')
  })
})
