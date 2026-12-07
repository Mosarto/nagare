import { useEffect, useId, useRef } from 'react'
import type { Title } from '../../../models/content'
import { EpisodeRow } from '../../components/episodes/episode-row'
import { RangeSelect } from '../../components/episodes/range-select'
import { SeasonTabs } from '../../components/episodes/season-tabs'
import { useEpisodeView } from '../../components/episodes/use-episode-view'
import { Skeleton } from '../../components/ui/skeleton'
import { hasWatched, useTracking, watchedRatio } from '../../hooks/tracking'

export function EpisodePanel({
  series,
  seriesId,
  seriesName,
  currentId,
  anchorSeason,
  anchorIndex,
}: {
  series: Title
  seriesId: string | null
  seriesName: string | null
  currentId: string
  anchorSeason: number
  anchorIndex: number
}) {
  const tracking = useTracking()
  const panelId = useId()
  const view = useEpisodeView(series.seasons, anchorSeason, anchorIndex)
  const listRef = useRef<HTMLUListElement>(null)
  const currentRef = useRef<HTMLLIElement | null>(null)
  const many = series.seasons.length > 1

  const setCurrent = (node: HTMLLIElement | null) => {
    currentRef.current = node
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll again when the visible slice or the episode changes
  useEffect(() => {
    const list = listRef.current
    const item = currentRef.current
    if (list && item) list.scrollTop = item.offsetTop - list.clientHeight / 2 + item.clientHeight / 2
  }, [currentId, view.season, view.range])

  return (
    <section className="wt-panel" aria-label="Episódios">
      <div className="wt-panel-head">
        <h2 className="wt-h2">Episódios</h2>
        <RangeSelect ranges={view.ranges} selected={view.range} onSelect={view.pickRange} />
      </div>
      {many && (
        <SeasonTabs
          names={series.seasons.map((season) => season.name)}
          selected={view.season}
          onSelect={view.pickSeason}
          label="Temporadas"
          panelId={panelId}
        />
      )}
      <div
        id={panelId}
        className="wt-list"
        {...(many ? { role: 'tabpanel', 'aria-labelledby': `${panelId}-tab-${view.season}` } : {})}
      >
        <ul ref={listRef} className="wt-ul">
          {view.visible.map(({ episode, number }) => {
            const current = episode.id === currentId
            return (
              <EpisodeRow
                key={episode.id}
                episode={episode}
                number={number}
                ratio={watchedRatio(tracking, episode.id)}
                watched={hasWatched(tracking, episode.id)}
                series={seriesId}
                seriesName={seriesName}
                current={current}
                compact
                innerRef={current ? setCurrent : undefined}
              />
            )
          })}
        </ul>
      </div>
    </section>
  )
}

export function PanelSkeleton({ tabs = false }: { tabs?: boolean }) {
  return (
    <section className="wt-panel" aria-label="Episódios" aria-busy="true">
      <div className="wt-panel-head">
        <h2 className="wt-h2">Episódios</h2>
        <Skeleton className="wt-skel-range" />
      </div>
      {tabs && <Skeleton className="wt-skel-tabs" />}
      <div className="wt-list">
        <div className="wt-ul wt-skel" role="status" aria-label="Carregando episódios">
          {[0, 1, 2, 3, 4, 5].map((slot) => (
            <Skeleton key={slot} className="wt-skel-row" />
          ))}
        </div>
      </div>
    </section>
  )
}
