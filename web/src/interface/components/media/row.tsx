import { Link } from '@tanstack/react-router'
import {
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { MeshText } from '../../mesh/text'
import { Icon } from '../ui/icon'

interface RowProps {
  title: string
  caption?: string | null
  ranked?: boolean
  wide?: boolean
  action?: ReactNode
  all?: '/animes' | '/filmes'
  children: ReactNode[]
}

const STOPS = 'a[href], button:not([data-skip-tab])'
const FIRST_STOP = 'a[href]'

export function Row({ title, caption, ranked = false, wide = false, action, all, children }: RowProps) {
  const headingId = useId()
  const rail = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ start: true, end: false })
  const [active, setActive] = useState(0)

  const measure = useCallback(() => {
    const element = rail.current
    if (!element) return
    setEdges({
      start: element.scrollLeft <= 2,
      end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 2,
    })
  }, [])

  useEffect(() => {
    const element = rail.current
    if (!element) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [measure])

  useEffect(() => {
    const tiles = rail.current?.children
    if (!tiles) return
    for (const [index, tile] of [...tiles].entries())
      for (const stop of tile.querySelectorAll(STOPS))
        stop.setAttribute('tabindex', index === active ? '0' : '-1')
  })

  const scrollBy = (direction: 1 | -1) =>
    rail.current?.scrollBy({
      left: direction * rail.current.clientWidth * 0.85,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })

  const tileOf = (node: EventTarget | null): number => {
    const tile = (node as HTMLElement | null)?.closest('.rail > li')
    return tile ? [...(rail.current?.children ?? [])].indexOf(tile) : -1
  }

  const onFocus = (event: FocusEvent<HTMLUListElement>) => {
    const index = tileOf(event.target)
    if (index >= 0) setActive(index)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const tiles = [...event.currentTarget.children]
    const current = tileOf(event.target)
    if (current < 0) return
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tiles.length - 1
          : Math.min(tiles.length - 1, Math.max(0, current + (event.key === 'ArrowRight' ? 1 : -1)))
    const target = tiles[next]?.querySelector<HTMLElement>(FIRST_STOP)
    if (!target) return
    event.preventDefault()
    setActive(next)
    target.setAttribute('tabindex', '0')
    target.focus()
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  if (children.length === 0) return null

  return (
    <section aria-labelledby={headingId} className={ranked ? 'row-top' : undefined}>
      <div className="row-h">
        <div className="row-t">
          <h2 id={headingId} className={ranked ? 'giant' : undefined}>
            {ranked ? <MeshText>{title}</MeshText> : title}
          </h2>
          {caption && <p className="row-cap">{caption}</p>}
        </div>
        {action}
        {all && (
          <Link to={all} className="all" aria-label={`Ver tudo: ${title}`}>
            Ver tudo
            <Icon name="right" />
          </Link>
        )}
        <div className="rb">
          <button
            type="button"
            className="ibtn"
            aria-label="Anterior"
            disabled={edges.start}
            onClick={() => scrollBy(-1)}
          >
            <Icon name="left" />
          </button>
          <button
            type="button"
            className="ibtn"
            aria-label="Próximo"
            disabled={edges.end}
            onClick={() => scrollBy(1)}
          >
            <Icon name="right" />
          </button>
        </div>
      </div>
      <ul
        ref={rail}
        className={`rail${wide ? ' wide' : ''}${ranked ? ' top' : ''}`}
        style={ranked ? ({ '--count': children.length } as React.CSSProperties) : undefined}
        onScroll={measure}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
      >
        {children.map((child, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: children are positional
          <li key={index} className={ranked ? `tile top${children.length >= 10 ? ' two' : ''}` : 'tile'}>
            {ranked && (
              <span className={`rank${index === 0 ? ' lead' : ''}`} aria-hidden="true">
                {index === 0 ? <MeshText>1</MeshText> : index + 1}
              </span>
            )}
            {child}
          </li>
        ))}
      </ul>
    </section>
  )
}
