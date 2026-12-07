import { Link } from '@tanstack/react-router'
import type { Genre } from '../../../controllers/genres'
import { MeshLayer } from '../../mesh/layer'
import { MeshWindow } from '../../mesh/window'
import { Icon } from '../ui/icon'
import './library.css'

export function GenreTile({ genre, lit = false }: { genre: Genre; lit?: boolean }) {
  return (
    <Link
      to="/categoria/$slug"
      params={{ slug: genre.slug }}
      className={`gt${lit ? ' lit mesh-host' : ''}`}
      aria-label={`Gênero ${genre.label}`}
    >
      {lit && <MeshLayer radius="0.75rem" />}
      {!lit && <MeshWindow as="span" className="gt-rule" radius="62.4375rem" />}
      <span aria-hidden className="gt-initial">
        {genre.label.charAt(0)}
      </span>
      <span className="gt-name">{genre.label}</span>
      <span aria-hidden className="gt-go">
        <Icon name="arrow" />
      </span>
    </Link>
  )
}
