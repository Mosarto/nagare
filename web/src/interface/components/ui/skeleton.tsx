export function Skeleton({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return <div aria-hidden className={`skeleton ${className}`.trim()} style={style} />
}

export function PosterSkeleton({ wide = false }: { wide?: boolean }) {
  return <Skeleton style={{ aspectRatio: wide ? '16 / 9' : '2 / 3' }} />
}

export function RowSkeleton({ wide = false }: { wide?: boolean }) {
  return (
    <div role="status" aria-label="Carregando">
      <div className="row-h">
        <Skeleton className="row-h-skeleton" />
      </div>
      <div className={`rail${wide ? ' wide' : ''}`}>
        {Array.from({ length: 8 }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
          <div key={i} className="tile">
            <PosterSkeleton wide={wide} />
            <Skeleton className="cap-skeleton" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function GridSkeleton({ count = 18 }: { count?: number }) {
  return (
    <div className="grid" role="status" aria-label="Carregando">
      {Array.from({ length: count }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
        <PosterSkeleton key={i} />
      ))}
    </div>
  )
}
