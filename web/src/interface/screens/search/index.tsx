import { Link, useSearch } from '@tanstack/react-router'
import { useEffect } from 'react'
import { featuredGenres } from '../../../controllers/genres'
import { checkSearchInput, SearchStatus } from '../../../controllers/search'
import { similarCards } from '../../../controllers/text'
import type { SearchHit } from '../../../models/content'
import { PageHeading } from '../../components/media/page-heading'
import { CardLink, PosterCard } from '../../components/media/poster-card'
import { Row } from '../../components/media/row'
import { SEARCH_INPUT_ID } from '../../components/shell/search-field'
import { QueryBoundary } from '../../components/states/query-state'
import { Button } from '../../components/ui/button'
import { Icon } from '../../components/ui/icon'
import { GridSkeleton, Skeleton } from '../../components/ui/skeleton'
import { useHome, useSearchResult } from '../../hooks/content'
import { useDocumentTitle } from '../../hooks/document-title'
import './search.css'

const EXAMPLES = ['Lanternfish Harbor', 'Clockwork Orchard', 'Ember Courier', 'Moss and Metal'] as const
const IDEA_GENRES = featuredGenres(6)
const FEW_RESULTS = 12
const SUGGESTED = 14

const focusField = () => document.getElementById(SEARCH_INPUT_ID)?.focus()

function GenreLinks({ label }: { label: string }) {
  return (
    <>
      <p className="try-label kicker" id="try-cats">
        {label}
      </p>
      <ul aria-labelledby="try-cats">
        {IDEA_GENRES.map((genre) => (
          <li key={genre.slug}>
            <Link to="/categoria/$slug" params={{ slug: genre.slug }}>
              {genre.label}
            </Link>
          </li>
        ))}
        <li>
          <Link to="/generos" className="try-all">
            Todos os gêneros
            <Icon name="right" />
          </Link>
        </li>
      </ul>
    </>
  )
}

function Ideas() {
  return (
    <div className="try">
      <p className="try-label kicker" id="try-search">
        Experimente buscar
      </p>
      <ul aria-labelledby="try-search">
        {EXAMPLES.map((name) => (
          <li key={name}>
            <Link to="/busca" search={{ q: name }}>
              {name}
            </Link>
          </li>
        ))}
      </ul>
      <GenreLinks label="Ou explore um gênero" />
    </div>
  )
}

function Notice({ title, text, action }: { title?: string; text: string; action?: boolean }) {
  return (
    <section className="state notice">
      <Icon name="search" />
      {title && <h2>{title}</h2>}
      <p>{text}</p>
      {action && (
        <Button variant="mesh" onClick={focusField}>
          <Icon name="search" />
          Digitar na busca
        </Button>
      )}
      <Ideas />
    </section>
  )
}

function Loading() {
  return (
    <>
      <div className="search-count">
        <Skeleton className="search-count-skeleton" />
      </div>
      <GridSkeleton count={12} />
    </>
  )
}

function Suggestions({ exclude }: { exclude: readonly string[] }) {
  const home = useHome()
  const cards = similarCards(home.data, new Set(exclude), SUGGESTED)
  return (
    <div className="search-more">
      {cards.length > 0 && (
        <Row title="Você também pode gostar">
          {cards.map((card) => (
            <CardLink key={card.id} card={card} />
          ))}
        </Row>
      )}
      <div className="try search-genres">
        <GenreLinks label="Ou explore por gênero" />
      </div>
    </div>
  )
}

function Hit({ hit }: { hit: SearchHit }) {
  const label = hit.kind && hit.kind.trim().toLowerCase() !== 'anime' ? hit.kind : null
  return (
    <PosterCard
      card={{
        id: hit.id,
        title: hit.title ?? hit.name,
        subtitle: label,
        image: hit.image,
        tags: [],
        audio: hit.audio,
        format: hit.format,
      }}
    />
  )
}

export default function SearchScreen() {
  const { q } = useSearch({ from: '/busca' })
  const active = checkSearchInput(q)
  const ready = active.status === SearchStatus.Ready
  const query = useSearchResult(ready ? active.text : '')
  const found = query.data?.items.length
  const none = ready && found === 0
  useDocumentTitle(active.text ? `Busca: ${active.text}` : 'Busca', {
    description: active.text
      ? `Resultados da busca por “${active.text}” no Nagare.`
      : 'Busque animes e filmes pelo nome no Nagare.',
  })

  useEffect(() => {
    if (!ready && window.matchMedia('(pointer: fine)').matches) focusField()
  }, [ready])

  return (
    <>
      <PageHeading
        title={none ? 'Busca' : ready ? `Resultados para «${active.text}»` : 'O que vamos assistir?'}
        pageKey={ready ? `search:${active.text}` : 'search'}
      />
      {!ready ? (
        <Notice
          text="Use o campo no topo da página e busque pelo nome de um anime ou filme. A busca começa com 2 letras."
          action
        />
      ) : (
        <QueryBoundary query={query} loading={<Loading />} heading="h2">
          {(result) =>
            result.items.length === 0 ? (
              <Notice
                title="Nada encontrado"
                text={`Não achamos resultados para “${active.text}”. Confira a grafia ou busque só por parte do nome.`}
              />
            ) : (
              <>
                <p className="search-count" role="status">
                  {found === 1 ? '1 resultado' : `${found} resultados`}
                </p>
                <ul className="grid">
                  {result.items.map((hit) => (
                    <li key={hit.id}>
                      <Hit hit={hit} />
                    </li>
                  ))}
                </ul>
                {result.items.length < FEW_RESULTS && (
                  <Suggestions exclude={result.items.map((hit) => hit.id)} />
                )}
              </>
            )
          }
        </QueryBoundary>
      )}
    </>
  )
}
