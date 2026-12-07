import { expect, test } from 'bun:test'
import { catalogPathOf } from '../../src/interface/lib/format'

test('a section heading points to the catalog it belongs to', () => {
  expect(catalogPathOf('Movies')).toBe('/filmes')
  expect(catalogPathOf('Filmes')).toBe('/filmes')
  expect(catalogPathOf('Top 10 popular series')).toBe('/animes')
  expect(catalogPathOf('Top 10 séries populares')).toBe('/animes')
  expect(catalogPathOf('Novidades da temporada')).toBeUndefined()
})
