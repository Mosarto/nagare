import { Link, useLocation, useParams } from '@tanstack/react-router'
import { useState } from 'react'
import { usableName } from '../../../controllers/episode-heading'
import { AUDIO_LABEL, AUDIO_SHORT, splitAudio } from '../../../controllers/text'
import { describeEpisode, describeTitle, findContinueTarget } from '../../../controllers/title'
import type { Title } from '../../../models/content'
import { FailureKind } from '../../../models/failure'
import type { TitlePreview } from '../../components/episodes/history-state'
import { NotFoundState } from '../../components/states/not-found-state'
import { ProblemState } from '../../components/states/problem-state'
import { Button, ButtonLink } from '../../components/ui/button'
import { Icon } from '../../components/ui/icon'
import { Kicker } from '../../components/ui/kicker'
import { Skeleton } from '../../components/ui/skeleton'
import { useToast } from '../../components/ui/toast'
import { asFailure } from '../../failure'
import { useKnownMovie, useTitle } from '../../hooks/content'
import { useDocumentTitle } from '../../hooks/document-title'
import { checkFavourite, resumeSeconds, useToggleFavourite, useTracking } from '../../hooks/tracking'
import { MeshText } from '../../mesh/text'
import { EpisodesSection } from './episodes-section'
import '../../components/media/media.css'
import './title.css'

const LONG_SYNOPSIS = 240

function Synopsis({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const long = text.length > LONG_SYNOPSIS
  return (
    <div className="tt-syn">
      <p className={long && !open ? 'syn tt-clamp' : 'syn'}>{text}</p>
      {long && (
        <button type="button" className="tt-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'ver menos' : 'ver mais'}
        </button>
      )}
    </div>
  )
}

function TitleBody({ title, fallback }: { title: Title; fallback: string | null }) {
  const tracking = useTracking()
  const toggle = useToggleFavourite()
  const toast = useToast()
  const view = describeTitle(title)
  const isSeries = title.seasons.length > 0
  const target = findContinueTarget(title, tracking)
  const favourite = checkFavourite(tracking, title.id)
  const facts = Object.entries(title.info).filter(([, value]) => value)
  const named = splitAudio(title.title ?? fallback ?? 'Título')
  const name = named.title
  useDocumentTitle(title.title ?? name, {
    description: title.synopsis ?? `Assista a ${name} no Nagare.`,
  })

  const playId = isSeries
    ? (target?.place.episode.id ?? view.first?.id ?? null)
    : view.playable
      ? title.id
      : null
  const movieResumes = !isSeries && resumeSeconds(tracking, title.id) > 0
  const label = target
    ? `Continuar ${describeEpisode(target.place)}`
    : movieResumes
      ? 'Continuar'
      : 'Assistir'

  const onFavourite = () => {
    toggle({ id: title.id, title: name, subtitle: title.subtitle, image: title.cover, audio: named.audio })
    toast(favourite ? `${name} saiu da Minha lista` : `${name} entrou na Minha lista`)
  }

  return (
    <>
      <section className="hero tt-hero" aria-labelledby="tt-name">
        <div className="hero-art">
          {title.cover && (
            <img src={title.cover} alt="" referrerPolicy="no-referrer" width={640} height={960} />
          )}
        </div>
        <div className="scrim" />
        <div className="hero-copy tt-copy">
          <Kicker>{isSeries ? 'Série' : 'Filme'}</Kicker>
          <h1 id="tt-name" className="display">
            {name}
          </h1>
          {named.audio && (
            <p className="meta">
              <i className="aud" title={AUDIO_LABEL[named.audio]}>
                {AUDIO_SHORT[named.audio]}
              </i>
              {AUDIO_LABEL[named.audio]}
            </p>
          )}
          {title.subtitle && title.subtitle.toLowerCase() !== title.title?.toLowerCase() && (
            <p className="meta">{title.subtitle}</p>
          )}
          {title.genres.length > 0 && (
            <ul className="chips" aria-label="Gêneros">
              {title.genres.map((genre) => (
                <li key={genre}>
                  <span>{genre}</span>
                </li>
              ))}
            </ul>
          )}
          {title.synopsis && <Synopsis text={title.synopsis} />}
          <div className="actions">
            {playId && (
              <ButtonLink
                variant="mesh"
                to="/assistir/$id"
                params={{ id: playId }}
                state={isSeries ? { series: title.id, play: true } : { play: true }}
              >
                <Icon name="play" />
                {label}
              </ButtonLink>
            )}
            <Button quiet aria-pressed={favourite} onClick={onFavourite}>
              <Icon name={favourite ? 'check' : 'plus'} />
              Minha lista
            </Button>
          </div>
        </div>
        {title.cover && (
          <div className="tt-cover" aria-hidden="true">
            <img src={title.cover} alt="" referrerPolicy="no-referrer" width={400} height={600} />
          </div>
        )}
      </section>
      <div className="page-pad tt-body">
        {isSeries ? (
          <EpisodesSection
            key={title.id}
            title={title}
            anchorSeason={target?.place.seasonIndex ?? 0}
            anchorIndex={target?.place.index ?? 0}
            seriesName={title.title ? name : fallback}
          />
        ) : view.playable ? (
          <section aria-labelledby="tt-players">
            <h2 id="tt-players" className="tt-h2">
              <MeshText>Players</MeshText>
            </h2>
            <ul className="tt-players">
              {title.players.map((player) => (
                <li key={player.id}>
                  <Link
                    to="/assistir/$id"
                    params={{ id: title.id }}
                    state={{ play: true, player: player.name }}
                    className="btn btn-ghost btn-sm"
                  >
                    <Icon name="play" />
                    {player.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <p className="tt-empty">Este título ainda não tem episódios nem players disponíveis.</p>
        )}
        {facts.length > 0 && (
          <dl className="facts">
            {facts.map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </>
  )
}

function TitleSkeleton({ preview }: { preview: TitlePreview | null }) {
  const name = preview?.title ?? null
  useDocumentTitle(name)
  return (
    <>
      <section className="hero tt-hero" aria-busy="true" aria-label="Carregando título">
        <div className="hero-art">
          {preview?.image && (
            <img src={preview.image} alt="" referrerPolicy="no-referrer" width={640} height={960} />
          )}
        </div>
        <div className="scrim" />
        <div className="hero-copy tt-copy">
          <Skeleton className="tt-sk-kicker" />
          {name ? <h1 className="display">{name}</h1> : <Skeleton className="tt-sk-name" />}
          {preview?.subtitle && preview.subtitle.toLowerCase() !== name?.toLowerCase() && (
            <p className="meta">{preview.subtitle}</p>
          )}
          <Skeleton className="tt-sk-chips" />
          <div className="tt-sk-lines">
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </div>
          <div className="actions">
            <Skeleton className="tt-sk-btn" />
            <Skeleton className="tt-sk-btn" />
          </div>
        </div>
        {preview?.image && (
          <div className="tt-cover" aria-hidden="true">
            <img src={preview.image} alt="" referrerPolicy="no-referrer" width={400} height={600} />
          </div>
        )}
      </section>
      <div className="page-pad tt-body" aria-hidden="true">
        <Skeleton className="tt-sk-h2" />
        <div className="ep-grid">
          {Array.from({ length: 8 }, (_, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
            <Skeleton key={index} className="tt-sk-ep" />
          ))}
        </div>
      </div>
    </>
  )
}

function TitleProblem({ failure, onRetry }: { failure: ReturnType<typeof asFailure>; onRetry: () => void }) {
  const missing = failure.kind === FailureKind.NotFound
  useDocumentTitle(missing ? 'Título não encontrado' : 'Não foi possível abrir o título')
  if (missing)
    return (
      <NotFoundState
        code="404"
        title="Título não encontrado"
        text="Esse endereço não leva a nenhum título. Ele pode ter saído do ar ou o link está incompleto."
      />
    )
  return <ProblemState failure={failure} onRetry={onRetry} />
}

export default function TitleScreen() {
  const { id } = useParams({ from: '/titulo/$id' })
  const preview = useLocation({ select: (location) => location.state.preview ?? null })
  const query = useTitle(id)
  const tracking = useTracking()
  const knownMovie = useKnownMovie(id)
  const shown: TitlePreview | null =
    preview?.id === id
      ? preview
      : knownMovie
        ? { id, title: knownMovie.title, subtitle: null, image: knownMovie.image }
        : null
  const remembered =
    usableName(shown?.title) ??
    usableName(tracking.history.find((entry) => entry.seriesId === id)?.subtitle) ??
    usableName(tracking.favourites.find((item) => item.id === id)?.title)
  if (query.data) return <TitleBody title={query.data} fallback={remembered} />
  if (query.isError)
    return <TitleProblem failure={asFailure(query.error)} onRetry={() => void query.refetch()} />
  return <TitleSkeleton preview={shown} />
}
