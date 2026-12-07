import { describe, expect, test } from 'bun:test'
import { categoryLabel } from '../../src/logic/category'
import { describeSearch, SearchStatus } from '../../src/logic/search-state'

describe('categoryLabel', () => {
  test('maps common genres to accented Portuguese', () => {
    expect(categoryLabel('acao')).toBe('Ação')
    expect(categoryLabel('comedia')).toBe('Comédia')
    expect(categoryLabel('ficcao-cientifica')).toBe('Ficção científica')
    expect(categoryLabel(' ACAO ')).toBe('Ação')
  })

  test('unknown slugs become a capitalised phrase', () => {
    expect(categoryLabel('mundo-estranho')).toBe('Mundo estranho')
    expect(categoryLabel('---')).toBe('')
  })
})

describe('describeSearch', () => {
  test('classifies the input', () => {
    expect(describeSearch('   ').status).toBe(SearchStatus.Empty)
    expect(describeSearch(' a ')).toEqual({ text: 'a', status: SearchStatus.Short })
    expect(describeSearch('  tide   caller ')).toEqual({ text: 'tide caller', status: SearchStatus.Ready })
    expect(describeSearch('x'.repeat(101)).status).toBe(SearchStatus.Long)
    expect(describeSearch('x'.repeat(100)).status).toBe(SearchStatus.Ready)
  })
})
