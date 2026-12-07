import { featuredGenres, GENRES } from '../../../controllers/genres'
import { GenreTile } from '../../components/library/genre-tile'
import { SurpriseButton } from '../../components/library/surprise-button'
import { PageHeading } from '../../components/media/page-heading'
import { useDocumentTitle } from '../../hooks/document-title'
import '../../components/library/library.css'

const ORDERED = featuredGenres(GENRES.length)

export default function GenresScreen() {
  useDocumentTitle('Gêneros')
  return (
    <>
      <PageHeading title="Gêneros" pageKey="genres" />
      <div className="lib-bar">
        <p className="lib-count">{GENRES.length} gêneros para explorar</p>
        <div className="lib-tools">
          <SurpriseButton />
        </div>
      </div>
      <ul className="gen-grid">
        {ORDERED.map((genre) => (
          <li key={genre.slug} className={genre.featured ? 'lit' : undefined}>
            <GenreTile genre={genre} lit={genre.featured} />
          </li>
        ))}
      </ul>
    </>
  )
}
