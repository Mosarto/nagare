import { useNavigate, useSearch } from '@tanstack/react-router'
import { CatalogKind } from '../../../models/content'
import { PageHeading } from '../../components/media/page-heading'
import { PagedCards } from '../../components/media/paged-cards'
import { useCatalogPage } from '../../hooks/content'
import { useDocumentTitle } from '../../hooks/document-title'

function CatalogScreen({
  kind,
  title,
  path,
}: {
  kind: CatalogKind
  title: string
  path: '/animes' | '/filmes'
}) {
  const { page = 1 } = useSearch({ from: path })
  const navigate = useNavigate()
  const query = useCatalogPage(kind, page)
  useDocumentTitle(page > 1 ? `${title}, página ${page}` : title, {
    description: `Todos os ${title.toLowerCase()} do Nagare, 40 por página.`,
  })
  return (
    <>
      <PageHeading title={title} pageKey={page} />
      <PagedCards
        query={query}
        page={page}
        scope={kind}
        empty="Nada por aqui ainda"
        onPage={(next) => void navigate({ to: path, search: { page: next > 1 ? next : undefined } })}
      />
    </>
  )
}

export const AnimesScreen = () => <CatalogScreen kind={CatalogKind.Anime} title="Animes" path="/animes" />
export const MoviesScreen = () => <CatalogScreen kind={CatalogKind.Movie} title="Filmes" path="/filmes" />
