import type { ReactNode } from 'react'
import type { Card } from '../../../models/content'
import { CardLink } from './poster-card'

export function Grid({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return <ul className={`grid${wide ? ' wide' : ''}`}>{children}</ul>
}

export function CardGrid({
  cards,
  progressOf,
  omitSubtitle,
}: {
  cards: Card[]
  progressOf?: (id: string) => number
  omitSubtitle?: string | null
}) {
  const wide = cards.length > 0 && cards.every((card) => card.shape === 'wide')
  return (
    <Grid wide={wide}>
      {cards.map((card) => (
        <li key={card.id}>
          <CardLink card={card} progress={progressOf?.(card.id)} omitSubtitle={omitSubtitle} />
        </li>
      ))}
    </Grid>
  )
}
