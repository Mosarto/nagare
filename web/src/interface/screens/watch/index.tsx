import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useLocation, useNavigate, useParams, useRouter } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { getTitle } from '../../../controllers/catalog'
import { describeHeading, usableName } from '../../../controllers/episode-heading'
import { findEpisode, findNeighbours } from '../../../controllers/title'
import type { Title } from '../../../models/content'
import { FailureKind } from '../../../models/failure'
import { splitAudio } from '../../../models/text'
import '../../components/episodes/history-state'
import { usePlayerPrefs } from '../../components/player/use-player-prefs'
import { NotFoundState } from '../../components/states/not-found-state'
import { QueryBoundary } from '../../components/states/query-state'
import { Button } from '../../components/ui/button'
import { Icon } from '../../components/ui/icon'
import { Kicker } from '../../components/ui/kicker'
import { Skeleton } from '../../components/ui/skeleton'
import { useComponents } from '../../context'
import { asFailure } from '../../failure'
import { unwrap } from '../../hooks/content'
import { useDocumentTitle } from '../../hooks/document-title'
import { rememberedSeries, usePlayerName, useTracking } from '../../hooks/tracking'
import { STALE } from '../../query-client'
import { EpisodePanel, PanelSkeleton } from './episode-panel'
import { Stage } from './stage'
import { parsedOf, useResolvedSeries } from './use-resolved-series'
import { useSeries } from './use-series'
import './watch.css'

interface BodyProps {
  title: Title
  id: string
  stateSeries: string | null
  autoplay: boolean
  chosen: string | null
  onChoose: (name: string, persist?: boolean) => void
}

function WatchBody({ title, id, stateSeries, autoplay, chosen, onChoose }: BodyProps) {
  const router = useRouter()
  const [prefs] = usePlayerPrefs()
  const navigate = useNavigate()
  const locationState = useLocation({ select: (location) => location.state })
  const isMovie = title.seasons.length === 0
  const stateName = usableName(locationState.seriesName)
  const knownName = useTracking().history.find((entry) => entry.id === id)?.subtitle
  const hintName = stateName ?? usableName(knownName)
  const stateSeriesTitle = useSeries(stateSeries).data?.title
  const needsName = stateSeriesTitle !== undefined && usableName(stateSeriesTitle) === null && !hintName
  const resolver = useResolvedSeries(id, title, !isMovie && (stateSeries === null || needsName), hintName)
  const seriesId = isMovie ? null : (stateSeries ?? resolver.data?.id ?? null)
  const seriesQuery = useSeries(seriesId)
  const series = seriesQuery.data ?? null
  const ownPlace = isMovie ? null : findEpisode(title, id)
  const pending =
    !isMovie && series === null && (resolver.isLoading || (seriesId !== null && seriesQuery.isLoading))
  const partial = !isMovie && series === null && !pending && ownPlace !== null
  const source = isMovie ? title : (series ?? (partial ? title : null))
  const place = source ? findEpisode(source, id) : null
  const { previous, next } = source ? findNeighbours(source, id) : { previous: null, next: null }
  const hasList = source !== null && place !== null && source.seasons.length > 0
  const waiting = pending && !hasList
  const lost = !isMovie && !hasList && !pending
  const heading = describeHeading({
    rawTitle: title.title,
    subtitle: title.subtitle,
    seriesTitle: series?.title ?? null,
    hintName: hintName ?? resolver.data?.name ?? null,
    place: place
      ? { seasonIndex: place.seasonIndex, index: place.index, name: place.episode.name }
      : ownPlace
        ? { seasonIndex: ownPlace.seasonIndex, index: ownPlace.index, name: ownPlace.episode.name }
        : null,
    isMovie,
    parsed: parsedOf(title),
  })
  const thumb = place?.episode.thumb ?? ownPlace?.episode.thumb ?? null
  const audio = splitAudio(usableName(series?.title) ?? usableName(title.title) ?? '').audio
  const state = (play: boolean) => ({
    ...(seriesId ? { series: seriesId } : {}),
    ...(heading.kicker ? { seriesName: heading.kicker } : {}),
    play,
    player: chosen ?? undefined,
  })
  useDocumentTitle(heading.documentTitle, {
    description: `Assista a ${heading.documentTitle} no Nagare.`,
  })

  const resolvedId = resolver.data?.id ?? null
  const shownName = heading.kicker
  useEffect(() => {
    if (!resolvedId || stateSeries !== null) return
    const here = router.buildLocation({ to: '/assistir/$id', params: { id } }).pathname
    if (router.state.location.pathname !== here) return
    navigate({
      to: '/assistir/$id',
      params: { id },
      state: { ...locationState, series: resolvedId, ...(shownName ? { seriesName: shownName } : {}) },
      replace: true,
      resetScroll: false,
      viewTransition: false,
    }).catch(() => undefined)
  }, [resolvedId, shownName, stateSeries, id, locationState, navigate, router])

  const stageRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!prefs.theatre) return
    const align = () => {
      const box = stageRef.current?.getBoundingClientRect()
      if (box && box.bottom > window.innerHeight)
        window.scrollBy({ top: box.top - barHeight(), behavior: 'instant' })
    }
    align()
    const later = window.setTimeout(align, 400)
    return () => window.clearTimeout(later)
  }, [prefs.theatre])

  const goTo = (target: { id: string } | null) => {
    if (target)
      navigate({ to: '/assistir/$id', params: { id: target.id }, state: state(true) }).catch(() => undefined)
  }
  const goBack = () =>
    router.history.canGoBack() ? router.history.back() : void navigate({ to: '/' }).catch(() => undefined)
  const backTo = seriesId ?? (isMovie ? id : null)
  const back = (
    <Button small onClick={goBack}>
      <Icon name="back" />
      Voltar
    </Button>
  )
  const searchName = heading.kicker
  const subtitle = usableName(title.subtitle)

  return (
    <div className={`page-pad wt${prefs.theatre ? ' is-theatre' : ''}`}>
      {!prefs.theatre && <div className="actions">{back}</div>}
      <div className={`wt-grid${hasList || waiting ? ' has-list' : ''}${prefs.theatre ? ' is-theatre' : ''}`}>
        <div className="wt-main">
          <div ref={stageRef} className="wt-stagewrap">
            <Stage
              episodeId={id}
              title={heading.overlayTitle}
              subtitle={heading.overlaySubtitle}
              isMovie={isMovie}
              players={title.players}
              chosen={chosen}
              onChoose={onChoose}
              backTo={backTo}
              mediaRef={{
                id,
                title: heading.trackTitle,
                subtitle: heading.trackSubtitle,
                image: title.cover,
                seriesId,
                thumb,
                audio,
              }}
              autoplay={autoplay}
              previous={previous}
              next={next}
              onPrevious={() => goTo(previous)}
              onNext={() => goTo(next)}
            />
          </div>
          <div className="wt-info">
            {isMovie ? (
              <Link to="/titulo/$id" params={{ id }} className="wt-series">
                <Kicker>Detalhes do filme</Kicker>
              </Link>
            ) : heading.kicker && seriesId ? (
              <Link to="/titulo/$id" params={{ id: seriesId }} className="wt-series">
                <Kicker>{heading.kicker}</Kicker>
              </Link>
            ) : heading.kicker ? (
              <p className="wt-series">
                <Kicker>{heading.kicker}</Kicker>
              </p>
            ) : null}
            <h1 className="wt-title">{heading.heading}</h1>
            {heading.label && (
              <p className="wt-meta">
                <span className="wt-label">
                  <span aria-hidden="true">{heading.label}</span>
                  <span className="wt-sr">{heading.spokenLabel}</span>
                </span>
                {heading.episodeName === null && subtitle && subtitle !== heading.kicker ? subtitle : null}
              </p>
            )}
            <div className="actions">
              {prefs.theatre && back}
              {previous && (
                <Link
                  to="/assistir/$id"
                  params={{ id: previous.id }}
                  state={state(true)}
                  className="btn btn-ghost btn-sm"
                >
                  <Icon name="left" />
                  Anterior
                </Link>
              )}
              {next && (
                <Link
                  to="/assistir/$id"
                  params={{ id: next.id }}
                  state={state(true)}
                  className="btn btn-ghost btn-sm"
                >
                  Próximo
                  <Icon name="right" />
                </Link>
              )}
            </div>
            {(lost || partial) && (
              <p className="wt-lost" role="status">
                {lost
                  ? 'Não achamos a série deste episódio, então a lista de episódios não está disponível.'
                  : 'Não achamos a série completa, então esta lista pode estar incompleta.'}
                {searchName && (
                  <>
                    {' '}
                    <Link to="/busca" search={{ q: searchName }}>
                      Buscar “{searchName}”
                    </Link>
                  </>
                )}
              </p>
            )}
          </div>
        </div>
        {hasList && source && place && (
          <aside className="wt-side">
            <EpisodePanel
              series={source}
              seriesId={seriesId}
              seriesName={heading.kicker}
              currentId={id}
              anchorSeason={place.seasonIndex}
              anchorIndex={place.index}
            />
          </aside>
        )}
        {waiting && (
          <aside className="wt-side">
            <PanelSkeleton tabs={title.seasons.length > 1} />
          </aside>
        )}
      </div>
    </div>
  )
}

const barHeight = (): number => {
  const bar = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar-h'))
  return Number.isFinite(bar)
    ? bar * Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
    : 60
}

function WatchSkeleton() {
  return (
    <div className="page-pad wt" aria-busy="true">
      <div className="wt-grid has-list">
        <div className="wt-main">
          <div className="wt-stagewrap" role="status" aria-label="Carregando">
            <Skeleton style={{ aspectRatio: '16 / 9', width: 'min(100%, calc((100vh - 18rem) * 16 / 9))' }} />
          </div>
        </div>
        <aside className="wt-side">
          <PanelSkeleton />
        </aside>
      </div>
    </div>
  )
}

function MissingEpisode() {
  useDocumentTitle('Episódio não encontrado')
  return (
    <NotFoundState
      code="404"
      title="Episódio não encontrado"
      text="Esse endereço não leva a nenhum episódio. Ele pode ter saído do ar ou o link está incompleto. Procure a série pelo nome ou volte ao início."
      actions={[
        { to: '/busca', label: 'Buscar', icon: 'search' },
        { to: '/animes', label: 'Ver animes', icon: 'tv' },
        { to: '/', label: 'Ir para o início', icon: 'home' },
      ]}
    />
  )
}

function useWatchTitle(id: string) {
  const components = useComponents()
  return useQuery({
    queryKey: ['content', 'title', id],
    queryFn: async () => unwrap(await getTitle(id, components)),
    staleTime: STALE.title,
    placeholderData: keepPreviousData,
  })
}

export default function WatchScreen() {
  const { id } = useParams({ from: '/assistir/$id' })
  const state = useLocation({ select: (location) => location.state })
  const playerName = usePlayerName()
  const tracking = useTracking()
  const [chosen, setChosen] = useState<string | null>(state.player ?? playerName.stored())
  const query = useWatchTitle(id)
  const shown = useRef<{ id: string; title: Title } | null>(null)
  if (query.data && !query.isPlaceholderData) shown.current = { id, title: query.data }

  const choose = (name: string, persist = true) => {
    if (persist) playerName.remember(name)
    setChosen(name)
  }

  const body = (bodyId: string, title: Title) => (
    <WatchBody
      title={title}
      id={bodyId}
      stateSeries={state.series ?? rememberedSeries(tracking, bodyId)}
      autoplay={state.play === true}
      chosen={chosen}
      onChoose={choose}
    />
  )

  if (shown.current && !query.isError) return body(shown.current.id, shown.current.title)

  if (query.isError && asFailure(query.error).kind === FailureKind.NotFound) return <MissingEpisode />

  return (
    <QueryBoundary query={query} loading={<WatchSkeleton />}>
      {(title) => body(id, title)}
    </QueryBoundary>
  )
}
