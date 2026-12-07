import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { describeRange } from '../../../controllers/title'
import { MeshLayer } from '../../mesh/layer'
import { Icon } from '../ui/icon'

interface RangeSelectProps {
  ranges: { start: number; end: number }[]
  selected: number
  onSelect: (index: number) => void
  label?: string
}

export function RangeSelect({ ranges, selected, onSelect, label = 'Episódios' }: RangeSelectProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(selected)
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const options = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    if (open) options.current[active]?.focus()
  }, [open, active])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  if (ranges.length < 2) return null

  const last = ranges.length - 1
  const current = ranges[selected]
  const close = (refocus: boolean) => {
    setOpen(false)
    if (refocus) button.current?.focus()
  }
  const choose = (index: number) => {
    onSelect(index)
    close(true)
  }
  const openAt = () => {
    setActive(selected)
    setOpen(true)
  }
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const to: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      Home: 0,
      End: last,
    }
    if (event.key in to) {
      event.preventDefault()
      setActive(to[event.key] as number)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close(true)
    } else if (event.key === 'Tab') close(true)
  }

  return (
    <div ref={wrap} className="ep-select">
      <span id={`${id}-label`}>{label}</span>
      <button
        ref={button}
        type="button"
        id={`${id}-button`}
        className="ep-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-labelledby={`${id}-label ${id}-button`}
        onClick={() => (open ? close(false) : openAt())}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            openAt()
          }
        }}
      >
        {current ? describeRange(current) : ''}
        <Icon name="right" />
      </button>
      {open && (
        <div
          id={`${id}-list`}
          role="listbox"
          aria-labelledby={`${id}-label`}
          className="ep-pop"
          onKeyDown={keys}
        >
          {ranges.map((range, index) => {
            const on = index === selected
            return (
              <button
                key={range.start}
                ref={(node) => {
                  options.current[index] = node
                }}
                type="button"
                role="option"
                aria-selected={on}
                tabIndex={index === active ? 0 : -1}
                className={`ep-opt${on ? ' is-on mesh-host' : ''}`}
                onClick={() => choose(index)}
                onFocus={() => setActive(index)}
              >
                {on && <MeshLayer radius="0.5rem" />}
                {describeRange(range)}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
