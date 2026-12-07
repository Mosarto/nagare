import { listPages } from '../../../controllers/pagination'
import { MeshLayer } from '../../mesh/layer'
import { Icon } from './icon'

interface PaginationProps {
  page: number
  lastPage: number
  onChange: (page: number) => void
}

export function Pagination({ page, lastPage, onChange }: PaginationProps) {
  if (lastPage <= 1) return null
  return (
    <nav className="pager" aria-label="Paginação">
      <button
        type="button"
        aria-label="Página anterior"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <Icon name="left" />
      </button>
      {listPages(page, lastPage).map((item, index) =>
        item === 'gap' ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: gaps are positional
          <span key={`gap-${index}`} className="gap" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            className={item === page ? 'mesh-host' : undefined}
            aria-label={`Página ${item}`}
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onChange(item)}
          >
            {item === page && <MeshLayer />}
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        aria-label="Próxima página"
        disabled={page >= lastPage}
        onClick={() => onChange(page + 1)}
      >
        <Icon name="right" />
      </button>
    </nav>
  )
}
