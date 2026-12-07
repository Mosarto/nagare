import { contractToHome, contractToPage, contractToSearch, contractToTitle } from '../../adapters/catalog'
import { contractToPlayer } from '../../adapters/player'
import type { HomeContract, PageContract, SearchContract, TitleContract } from '../../contract/in/catalog'
import type { PlayerContract } from '../../contract/in/player'
import { type Either, err, ok } from '../../models/either'
import type { Failure } from '../../models/failure'
import type { ContentGateway } from '../../models/ports'
import type { HttpClient } from './client'

function mapped<C, M>(result: Either<C, Failure>, adapt: (contract: C) => M): Either<M, Failure> {
  return result.ok ? ok(adapt(result.value)) : err(result.error)
}

const segment = encodeURIComponent

export function createContentGateway(http: HttpClient): ContentGateway {
  return {
    async home() {
      return mapped(await http.get<HomeContract>('/v1/home'), contractToHome)
    },
    async search(query) {
      const path = `/v1/search?${new URLSearchParams({ q: query })}`
      return mapped(await http.get<SearchContract>(path), contractToSearch)
    },
    async catalogPage(kind, page) {
      return mapped(await http.get<PageContract>(`/v1/catalog/${kind}?page=${page}`), contractToPage)
    },
    async categoryPage(slug, page) {
      return mapped(
        await http.get<PageContract>(`/v1/categories/${segment(slug)}?page=${page}`),
        contractToPage,
      )
    },
    async title(id) {
      return mapped(await http.get<TitleContract>(`/v1/titles/${segment(id)}`), contractToTitle)
    },
    async player(id) {
      return mapped(await http.get<PlayerContract>(`/v1/players/${segment(id)}`), contractToPlayer)
    },
  }
}
