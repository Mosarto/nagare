import { Link } from '@tanstack/react-router'
import { useLayoutEffect, useRef } from 'react'
import type { Episode } from '../../../models/content'
import { MeshProgress } from '../../mesh/window'
import { ArtImage } from '../media/art-image'
import { Icon } from '../ui/icon'
import './episodes.css'
import { rove } from './roving'

interface EpisodeRowProps {
  episode: Episode
  number: number
  ratio: number
  watched: boolean
  series: string | null
  seriesName?: string | null
  current?: boolean
  compact?: boolean
  innerRef?: (node: HTMLLIElement | null) => void
}

export function EpisodeRow({
  episode,
  number,
  ratio,
  watched,
  series,
  seriesName = null,
  current = false,
  compact = false,
  innerRef,
}: EpisodeRowProps) {
  const heading = episode.name ?? episode.title ?? `Episódio ${number}`
  const sub = episode.name ? episode.title : null
  const item = useRef<HTMLLIElement | null>(null)
  useLayoutEffect(() => rove(item.current), [])
  return (
    <li
      ref={(node) => {
        item.current = node
        innerRef?.(node)
      }}
      className="ep-item"
    >
      <Link
        to="/assistir/$id"
        params={{ id: episode.id }}
        state={{
          ...(series ? { series } : {}),
          ...(seriesName ? { seriesName } : {}),
          play: true,
        }}
        className={`ep-row${compact ? ' compact' : ''}${current ? ' current' : ''}`}
        aria-current={current ? 'true' : undefined}
      >
        <span className="ep-thumb">
          <ArtImage src={episode.thumb} width={320} height={180} />
          <span className="ep-num" aria-hidden="true">
            {number}
          </span>
          {ratio > 0 && !watched && <MeshProgress value={ratio} label="Progresso assistido" />}
        </span>
        <span className="ep-text">
          <b title={heading}>{heading}</b>
          {sub && <small>{sub}</small>}
          {watched && (
            <small className="ep-seen">
              <Icon name="check" /> Assistido
            </small>
          )}
          {current && <small className="ep-seen">Assistindo agora</small>}
        </span>
      </Link>
    </li>
  )
}
