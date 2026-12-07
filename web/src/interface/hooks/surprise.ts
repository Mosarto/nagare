import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { getCatalogPage } from '../../controllers/catalog'
import { choosePageNumber, chooseSurprise, SURPRISE_MIN_POOL, surprisePool } from '../../controllers/library'
import { CatalogKind, type Home, type Page } from '../../models/content'
import { useToast } from '../components/ui/toast'
import { useComponents } from '../context'
import { unwrap } from './content'

let lastPick: string | null = null

const pagesOf = (entries: [unknown, Page | undefined][]): Page[] =>
  entries.flatMap(([, data]) => (data ? [data] : []))

export function useSurprise() {
  const client = useQueryClient()
  const components = useComponents()
  const navigate = useNavigate()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const running = useRef(false)

  const run = async () => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      const home = client.getQueryData<Home>(['content', 'home'])
      const catalog = pagesOf(
        client.getQueriesData<Page>({ queryKey: ['content', 'catalog', CatalogKind.Anime] }),
      )
      const categories = pagesOf(client.getQueriesData<Page>({ queryKey: ['content', 'category'] }))
      let pool = surprisePool([...catalog, ...categories], home)
      if (pool.length < SURPRISE_MIN_POOL) {
        const lastPage = catalog.reduce<number | null>(
          (best, page) => Math.max(best ?? 0, page.lastPage),
          null,
        )
        const number = choosePageNumber(lastPage, Math.random)
        const fetched = await client.fetchQuery({
          queryKey: ['content', 'catalog', CatalogKind.Anime, number],
          queryFn: async () => unwrap(await getCatalogPage(CatalogKind.Anime, number, components)),
        })
        pool = surprisePool([fetched, ...catalog, ...categories], home)
      }
      const pick = chooseSurprise(pool, lastPick, Math.random)
      if (!pick) {
        toast('Não encontramos um título para sugerir agora.')
        return
      }
      lastPick = pick.id
      await navigate({ to: '/titulo/$id', params: { id: pick.id } })
    } catch {
      toast('Não foi possível sortear agora. Tente de novo em instantes.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return { run, busy }
}
