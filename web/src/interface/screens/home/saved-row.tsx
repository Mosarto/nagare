import { Link } from '@tanstack/react-router'
import { PosterCard } from '../../components/media/poster-card'
import { Row } from '../../components/media/row'
import { Icon } from '../../components/ui/icon'
import { useTracking } from '../../hooks/tracking'

const MAX_CARDS = 20

export function SavedRow() {
  const favourites = useTracking().favourites.slice(0, MAX_CARDS)
  return (
    <Row
      title="Minha lista"
      action={
        <Link to="/minha-lista" className="all" aria-label="Ver tudo: Minha lista">
          Ver tudo
          <Icon name="right" />
        </Link>
      }
    >
      {favourites.map((entry) => (
        <PosterCard key={entry.id} card={{ ...entry, tags: [] }} />
      ))}
    </Row>
  )
}
