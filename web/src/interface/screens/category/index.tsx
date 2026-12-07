import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { labelCategory } from '../../../controllers/category'
import { FailureKind } from '../../../models/failure'
import { PageHeading } from '../../components/media/page-heading'
import { PagedCards } from '../../components/media/paged-cards'
import { NotFoundState } from '../../components/states/not-found-state'
import { asFailure } from '../../failure'
import { useCategoryPage } from '../../hooks/content'
import { useDocumentTitle } from '../../hooks/document-title'

export default function CategoryScreen() {
  const { slug } = useParams({ from: '/categoria/$slug' })
  const { page = 1 } = useSearch({ from: '/categoria/$slug' })
  const navigate = useNavigate()
  const query = useCategoryPage(slug, page)
  const label = labelCategory(slug) || 'Categoria'
  const missing = query.isError && asFailure(query.error).kind === FailureKind.NotFound
  useDocumentTitle(missing ? 'Categoria não encontrada' : page > 1 ? `${label}, página ${page}` : label, {
    description: `Animes e filmes de ${label} no Nagare.`,
  })
  if (missing)
    return (
      <NotFoundState
        code="404"
        title="Categoria não encontrada"
        text="Não existe uma categoria com esse nome. Escolha um dos gêneros do catálogo ou procure pelo título."
        actions={[
          { to: '/generos', label: 'Ver gêneros', icon: 'tv' },
          { to: '/animes', label: 'Ver animes' },
          { to: '/busca', label: 'Buscar', icon: 'search' },
        ]}
      />
    )
  return (
    <>
      <PageHeading title={label} pageKey={`${slug}:${page}`} />
      <PagedCards
        query={query}
        page={page}
        scope={slug}
        empty="Nenhum título nesta categoria"
        omitSubtitle={label}
        onPage={(next) =>
          void navigate({
            to: '/categoria/$slug',
            params: { slug },
            search: { page: next > 1 ? next : undefined },
          })
        }
      />
    </>
  )
}
