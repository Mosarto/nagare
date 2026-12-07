import type { Components } from '../components'
import { markFormat } from '../logic/discovery'
import { isSearchable, normalizeQuery } from '../logic/search'
import { CatalogKind, type Home, type Page, type SearchResult, type Title } from '../models/content'
import { err, ok } from '../models/either'
import { FailureKind, failure } from '../models/failure'
import type { Outcome } from '../models/ports'
import { ContentFormat } from '../models/text'

type Needs = Pick<Components, 'content'>

export const getHome = (components: Needs): Outcome<Home> => components.content.home()

export async function getSearchResult(rawQuery: string, components: Needs): Outcome<SearchResult> {
  const query = normalizeQuery(rawQuery)
  if (!isSearchable(query)) return err(failure(FailureKind.Invalid))
  return components.content.search(query)
}

export async function getCatalogPage(kind: CatalogKind, page: number, components: Needs): Outcome<Page> {
  const result = await components.content.catalogPage(kind, page)
  if (!result.ok) return result
  const format = kind === CatalogKind.Movie ? ContentFormat.Movie : ContentFormat.Series
  return ok(markFormat(result.value, format))
}

export const getCategoryPage = (slug: string, page: number, components: Needs): Outcome<Page> =>
  components.content.categoryPage(slug, page)

export const getTitle = (id: string, components: Needs): Outcome<Title> => components.content.title(id)
