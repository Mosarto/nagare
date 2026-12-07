import './media.css'
import './card-state'
import { Link } from '@tanstack/react-router'
import { type MouseEvent, useState } from 'react'
import { AUDIO_LABEL, AUDIO_SHORT } from '../../../controllers/text'
import type { Card } from '../../../models/content'
import { foldName } from '../../../models/text'
import { usePrefetchIntent } from '../../hooks/prefetch'
import { MeshProgress } from '../../mesh/window'
import { Icon } from '../ui/icon'
import { ArtImage } from './art-image'
import { FavouriteToggle } from './favourite-toggle'

export type CardData = Pick<Card, 'id' | 'title' | 'subtitle' | 'image' | 'tags'> &
  Partial<Pick<Card, 'shape' | 'audio' | 'format' | 'quality' | 'score'>>

interface CardProps {
  card: CardData
  progress?: number
  series?: string | null
  rank?: number
  omitSubtitle?: string | null
}

const sameLabel = (a: string | null | undefined, b: string | null | undefined): boolean =>
  !!a && !!b && foldName(a) === foldName(b)

function Info({ card }: { card: CardData }) {
  const parts = [
    card.format === 'movie' ? 'Filme' : null,
    card.quality ?? null,
    card.score ? `★ ${card.score}` : null,
  ].filter(Boolean)
  if (parts.length === 0) return null
  return (
    <span className="info" aria-hidden="true">
      {parts.join(' · ')}
    </span>
  )
}

function Art({
  card,
  wide,
  progress,
  subtitle,
}: {
  card: CardData
  wide: boolean
  progress?: number
  subtitle: string | null
}) {
  const badge = card.tags[0]
  return (
    <>
      <span className="pw">
        <span className={`poster${wide ? ' wide' : ''}`}>
          <ArtImage src={card.image} width={wide ? 640 : 200} height={wide ? 360 : 300} />
          {badge && <span className="badge">{badge}</span>}
          <span className="hov">
            <i>
              <Icon name="play" />
            </i>
          </span>
          <Info card={card} />
          {progress !== undefined && progress > 0 && (
            <MeshProgress value={progress} label="Progresso assistido" />
          )}
        </span>
      </span>
      <span className="cap">
        <b title={card.title ?? undefined}>{card.title ?? 'Sem título'}</b>
        <span title={subtitle ?? undefined}>
          {card.audio && <i className="aud">{AUDIO_SHORT[card.audio]}</i>}
          {subtitle}
        </span>
      </span>
    </>
  )
}

const COVER_NAME = 'cover'
const COVER_HOLD_MS = 2000

function nameCover(event: MouseEvent<HTMLElement>) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return
  const image = event.currentTarget.querySelector<HTMLElement>('.poster img')
  if (!image) return
  image.style.viewTransitionName = COVER_NAME
  window.setTimeout(() => image.style.removeProperty('view-transition-name'), COVER_HOLD_MS)
}

function labelOf(card: CardData, rank?: number): string | undefined {
  if (!card.title) return undefined
  return [
    rank ? `Número ${rank}: ${card.title}` : card.title,
    card.audio ? AUDIO_LABEL[card.audio].toLowerCase() : null,
  ]
    .filter(Boolean)
    .join(', ')
}

function Wrap({ card, children }: { card: CardData; children: React.ReactNode }) {
  const [engaged, setEngaged] = useState(false)
  return (
    <div
      className="card-wrap"
      onPointerEnter={() => setEngaged(true)}
      onFocusCapture={() => setEngaged(true)}
    >
      {children}
      {engaged && <FavouriteToggle card={card} />}
    </div>
  )
}

export function PosterCard({ card, progress, rank, omitSubtitle }: CardProps) {
  const intent = usePrefetchIntent(card.id)
  const subtitle =
    sameLabel(card.subtitle, omitSubtitle) || sameLabel(card.subtitle, card.title) ? null : card.subtitle
  return (
    <Wrap card={card}>
      <Link
        to="/titulo/$id"
        params={{ id: card.id }}
        state={{
          preview: { id: card.id, title: card.title, subtitle: card.subtitle, image: card.image },
          ...(card.format === 'movie' ? { movie: true } : {}),
        }}
        className="card"
        aria-label={labelOf(card, rank)}
        onClick={nameCover}
        {...intent}
      >
        <Art card={card} wide={false} progress={progress} subtitle={subtitle} />
      </Link>
    </Wrap>
  )
}

export function WideCard({ card, progress, series }: CardProps) {
  const label = [card.title, card.subtitle].filter(Boolean).join(' · ')
  return (
    <Link
      to="/assistir/$id"
      params={{ id: card.id }}
      state={{
        ...(series ? { series } : {}),
        ...(card.title ? { seriesName: card.title } : {}),
        play: true,
      }}
      className="card"
      aria-label={label || undefined}
    >
      <Art
        card={card}
        wide
        progress={progress}
        subtitle={sameLabel(card.subtitle, card.title) ? null : card.subtitle}
      />
    </Link>
  )
}

export function CardLink({ card, progress, rank, omitSubtitle }: CardProps) {
  return card.shape === 'wide' ? (
    <WideCard card={card} progress={progress} />
  ) : (
    <PosterCard card={card} progress={progress} rank={rank} omitSubtitle={omitSubtitle} />
  )
}
