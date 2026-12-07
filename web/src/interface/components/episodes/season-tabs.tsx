import { type KeyboardEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MeshLayer } from '../../mesh/layer'

interface SeasonTabsProps {
  names: string[]
  selected: number
  onSelect: (index: number) => void
  label: string
  panelId: string
}

export function SeasonTabs({ names, selected, onSelect, label, panelId }: SeasonTabsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const strip = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: false, end: false })

  const measure = useCallback(() => {
    const node = strip.current
    if (!node) return
    const start = node.scrollLeft > 1
    const end = node.scrollLeft + node.clientWidth < node.scrollWidth - 1
    setEdges((previous) => (previous.start === start && previous.end === end ? previous : { start, end }))
  }, [])

  useEffect(() => {
    const node = strip.current
    if (!node) return
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [measure])

  // biome-ignore lint/correctness/useExhaustiveDependencies: bring the chosen tab into view when the selection changes
  useLayoutEffect(() => {
    const node = strip.current
    const tab = refs.current[selected]
    if (!node || !tab) return
    node.scrollLeft = tab.offsetLeft - (node.clientWidth - tab.offsetWidth) / 2
    measure()
  }, [selected, names.length, measure])

  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = names.length - 1
    const target =
      event.key === 'ArrowRight'
        ? (index + 1) % names.length
        : event.key === 'ArrowLeft'
          ? (index - 1 + names.length) % names.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null
    if (target === null) return
    event.preventDefault()
    onSelect(target)
    refs.current[target]?.focus()
  }

  return (
    <div className={`season-wrap${edges.start ? ' has-start' : ''}${edges.end ? ' has-end' : ''}`}>
      <div ref={strip} className="season-tabs" role="tablist" aria-label={label} onScroll={measure}>
        {names.map((name, index) => {
          const active = index === selected
          return (
            <button
              key={name}
              ref={(node) => {
                refs.current[index] = node
              }}
              type="button"
              role="tab"
              id={`${panelId}-tab-${index}`}
              aria-selected={active}
              aria-controls={panelId}
              tabIndex={active ? 0 : -1}
              className={`season-tab${active ? ' mesh-host' : ''}`}
              onClick={() => onSelect(index)}
              onKeyDown={(event) => move(event, index)}
            >
              {active && <MeshLayer radius="62.4375rem" />}
              {name}
            </button>
          )
        })}
      </div>
    </div>
  )
}
