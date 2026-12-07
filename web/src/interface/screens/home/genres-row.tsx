import { Link } from '@tanstack/react-router'
import { featuredGenres } from '../../../controllers/genres'
import { GenreTile } from '../../components/library/genre-tile'
import { Row } from '../../components/media/row'
import { Icon } from '../../components/ui/icon'

const STRIP = featuredGenres(14)

export function GenresRow() {
  return (
    <Row
      title="Explore por gênero"
      wide
      action={
        <Link to="/generos" className="all" aria-label="Ver todos os gêneros">
          Todos os gêneros
          <Icon name="right" />
        </Link>
      }
    >
      {STRIP.map((genre) => (
        <GenreTile key={genre.slug} genre={genre} lit={genre.featured} />
      ))}
    </Row>
  )
}
