import { Link, useLocation, useParams } from '@tanstack/react-router'
import { useEffect } from 'react'
import { describeHeading, spokenCode, usableName } from '../../../controllers/episode-heading'
import { Section } from '../../../controllers/nav'
import { describeEpisode, describeTitle, findEpisode } from '../../../controllers/title'
import { TitleKind } from '../../../models/content'
import '../episodes/history-state'
import { useKnownMovie, useTitle } from '../../hooks/content'
import { useTracking } from '../../hooks/tracking'

interface Props {
  watching: boolean
  section: Section | null
  onKind: (kind: TitleKind | null) => void
}

export function ContextBar({ watching, section, onKind }: Props) {
  const { id = '' } = useParams({ strict: false }) as { id?: string }
  const seriesId = useLocation({ select: (location) => (watching ? (location.state.series ?? null) : null) })
  const own = useTitle(id)
  const owner = useTitle(seriesId ?? id)
  const source = owner.data ?? own.data
  const stateName = useLocation({
    select: (location) => usableName(location.state.seriesName ?? location.state.preview?.title),
  })
  const remembered = usableName(useTracking().history.find((entry) => entry.id === id)?.subtitle)
  const fromMovie = useLocation({ select: (location) => location.state.movie === true })
  const knownMovie = useKnownMovie(id)
  const closedMovie = !watching && own.isError && (fromMovie || knownMovie !== null)
  const kind = source ? describeTitle(source).kind : closedMovie ? TitleKind.Playable : null
  const place = watching && source ? findEpisode(source, id) : null
  const episode = own.data?.episode
  const unresolved = watching && !(seriesId && owner.data) && (own.data?.seasons.length ?? 0) > 0
  const name = unresolved
    ? describeHeading({
        rawTitle: own.data?.title ?? null,
        subtitle: own.data?.subtitle ?? null,
        seriesTitle: null,
        hintName: stateName ?? remembered,
        place: null,
        isMovie: false,
        parsed: episode ? { series: episode.series, season: episode.season, episode: episode.number } : null,
      }).kicker
    : (usableName(source?.title) ?? (closedMovie ? knownMovie?.title : undefined) ?? stateName ?? remembered)

  useEffect(() => {
    onKind(kind)
    return () => onKind(null)
  }, [kind, onKind])

  const movies = section === Section.Movies
  const crumbs = [
    <Link key="section" to={movies ? '/filmes' : '/animes'}>
      {movies ? 'Filmes' : 'Animes'}
    </Link>,
  ]
  if (name) {
    crumbs.push(
      seriesId && watching ? (
        <Link
          key="title"
          to="/titulo/$id"
          params={{ id: seriesId }}
          state={{ preview: { id: seriesId, title: name, subtitle: null, image: null } }}
        >
          {name}
        </Link>
      ) : (
        <span key="title" aria-current={place ? undefined : 'page'}>
          {name}
        </span>
      ),
    )
  }
  if (place) {
    crumbs.push(
      <span key="episode" aria-current="page">
        <span aria-hidden="true">{describeEpisode(place)}</span>
        <span className="sr">{spokenCode(describeEpisode(place))}</span>
      </span>,
    )
  }

  return (
    <nav aria-label="Você está em" className="crumbs">
      <ol>
        {crumbs.map((crumb) => (
          <li key={crumb.key}>{crumb}</li>
        ))}
      </ol>
    </nav>
  )
}
