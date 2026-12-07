import { useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState } from 'react'
import { EPISODE_RANGE_SIZE, rangeOfIndex } from '../../../controllers/title'
import type { Title } from '../../../models/content'
import { EpisodeRow } from '../../components/episodes/episode-row'
import { RangeSelect } from '../../components/episodes/range-select'
import { SeasonTabs } from '../../components/episodes/season-tabs'
import { useEpisodeView } from '../../components/episodes/use-episode-view'
import { hasWatched, useTracking, watchedRatio } from '../../hooks/tracking'
import { MeshText } from '../../mesh/text'
import { JumpField } from './jump-field'

const JUMP_MIN_EPISODES = 13

export function EpisodesSection({
  title,
  anchorSeason,
  anchorIndex,
  seriesName,
}: {
  title: Title
  anchorSeason: number
  anchorIndex: number
  seriesName: string | null
}) {
  const tracking = useTracking()
  const panelId = useId()
  const navigate = useNavigate()
  const { temporada: season, faixa: range } = useSearch({ from: '/titulo/$id' })
  const fromUrl = season !== undefined || range !== undefined
  const view = useEpisodeView(
    title.seasons,
    fromUrl ? Math.min((season ?? 1) - 1, title.seasons.length - 1) : anchorSeason,
    fromUrl ? ((range ?? 1) - 1) * EPISODE_RANGE_SIZE : anchorIndex,
  )
  const panel = useRef<HTMLDivElement>(null)
  const [wanted, setWanted] = useState<number | null>(null)
  const seasonName = title.seasons[view.season]?.name ?? 'Episódios'
  const many = title.seasons.length > 1
  const rangeStart = view.ranges[view.range]?.start ?? 0

  const place = (nextSeason: number, nextRange: number) =>
    void navigate({
      to: '.',
      search: { temporada: nextSeason + 1, faixa: nextRange + 1 },
      replace: true,
      resetScroll: false,
    })

  useEffect(() => {
    if (wanted === null || wanted - 1 < rangeStart || wanted - 1 >= rangeStart + view.visible.length) return
    const row = panel.current?.querySelectorAll('.ep-grid > li')[wanted - 1 - rangeStart]
    const link = row?.querySelector<HTMLElement>('a')
    if (!link) return
    link.focus()
    link.scrollIntoView({ block: 'center', behavior: 'smooth' })
    setWanted(null)
  }, [wanted, rangeStart, view.visible.length])

  return (
    <section className="tt-episodes" aria-labelledby={`${panelId}-h`}>
      <div className="tt-episodes-head">
        <h2 id={`${panelId}-h`} className="tt-h2">
          <MeshText>{many ? 'Episódios' : seasonName}</MeshText>
        </h2>
        <span className="kicker">
          {view.total} {view.total === 1 ? 'episódio' : 'episódios'}
        </span>
      </div>
      <div className="tt-episodes-bar">
        {many && (
          <SeasonTabs
            names={title.seasons.map((item) => item.name)}
            selected={view.season}
            onSelect={(index) => place(index, 0)}
            label="Temporadas"
            panelId={panelId}
          />
        )}
        <RangeSelect
          ranges={view.ranges}
          selected={view.range}
          onSelect={(index) => place(view.season, index)}
        />
        {view.total >= JUMP_MIN_EPISODES && (
          <JumpField
            key={view.season}
            total={view.total}
            onJump={(number) => {
              place(view.season, rangeOfIndex(number - 1))
              setWanted(number)
            }}
          />
        )}
      </div>
      <div
        id={panelId}
        ref={panel}
        {...(many ? { role: 'tabpanel', 'aria-labelledby': `${panelId}-tab-${view.season}` } : {})}
      >
        {view.visible.length === 0 ? (
          <p className="tt-empty">Esta temporada ainda não tem episódios.</p>
        ) : (
          <ul className="ep-grid">
            {view.visible.map(({ episode, number }) => (
              <EpisodeRow
                key={episode.id}
                episode={episode}
                number={number}
                ratio={watchedRatio(tracking, episode.id)}
                watched={hasWatched(tracking, episode.id)}
                series={title.id}
                seriesName={seriesName}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
