import { Fragment } from 'react'
import { similarCards } from '../../../controllers/text'
import type { Home } from '../../../models/content'
import { Band } from '../../components/media/band'
import { CardLink } from '../../components/media/poster-card'
import { Row } from '../../components/media/row'
import { QueryBoundary } from '../../components/states/query-state'
import { ButtonLink } from '../../components/ui/button'
import { Icon } from '../../components/ui/icon'
import { RowSkeleton, Skeleton } from '../../components/ui/skeleton'
import { useHome } from '../../hooks/content'
import { useDocumentTitle } from '../../hooks/document-title'
import { useContinueCards } from '../../hooks/library'
import { catalogPathOf } from '../../lib/format'
import { ContinueRow } from './continue-row'
import { GenresRow } from './genres-row'
import { Hero } from './hero'
import { SavedRow } from './saved-row'
import { SurpriseBlock } from './surprise'
import './home.css'

const BAND_AFTER = 1

const NO_IDS: ReadonlySet<string> = new Set()

function HomeBand({ home }: { home?: Home }) {
  const posters = similarCards(home, NO_IDS, 3).map((card) => card.image)
  return (
    <Band
      posters={posters}
      title="Encontre o seu próximo anime"
      text="Explore todos os animes e filmes disponíveis, página por página."
    >
      <ButtonLink variant="light" to="/animes">
        <Icon name="tv" />
        Ver animes
      </ButtonLink>
      <ButtonLink variant="ghost" to="/filmes">
        <Icon name="film" />
        Ver filmes
      </ButtonLink>
    </Band>
  )
}

export default function HomeScreen() {
  useDocumentTitle(null)
  const home = useHome()
  const hasContinue = useContinueCards().length > 0
  return (
    <>
      <h1 className="sr">Nagare, animes e filmes</h1>
      <QueryBoundary
        query={home}
        heading="h2"
        loading={
          <>
            <Skeleton className="hero-skeleton" />
            <div className="rows lifted">
              {hasContinue && <RowSkeleton wide />}
              <RowSkeleton wide />
              <RowSkeleton />
            </div>
          </>
        }
      >
        {(data) => (
          <>
            <Hero slides={data.slides} />
            <div className="rows lifted">
              <ContinueRow />
              {data.sections.map((section, position) => (
                <Fragment
                  // biome-ignore lint/suspicious/noArrayIndexKey: titles can repeat
                  key={`${position}:${section.title}`}
                >
                  <Row
                    title={section.title}
                    caption={section.caption}
                    ranked={!!section.ranking}
                    all={catalogPathOf(section.title)}
                    wide={section.items.length > 0 && section.items.every((card) => card.shape === 'wide')}
                  >
                    {section.items.map((card, index) => (
                      <CardLink key={card.id} card={card} rank={section.ranking ? index + 1 : undefined} />
                    ))}
                  </Row>
                  {position === BAND_AFTER && <HomeBand home={data} />}
                </Fragment>
              ))}
              {data.sections.length <= BAND_AFTER && <HomeBand home={data} />}
              <SavedRow />
              <GenresRow />
              <SurpriseBlock />
            </div>
          </>
        )}
      </QueryBoundary>
    </>
  )
}
