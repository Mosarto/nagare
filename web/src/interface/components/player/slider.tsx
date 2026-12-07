import { type CSSProperties, type KeyboardEvent, type PointerEvent, useRef, useState } from 'react'
import { MeshWindow } from '../../mesh/window'

interface SliderProps {
  label: string
  value: number
  max: number
  step: number
  valueText: string
  className?: string
  buffered?: number
  tooltip?: (ratio: number) => string
  onInput: (value: number, final: boolean) => void
}

const fraction = (event: PointerEvent, element: HTMLElement): number => {
  const rect = element.getBoundingClientRect()
  return rect.width > 0 ? Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)) : 0
}

export function Slider({
  label,
  value,
  max,
  step,
  valueText,
  className = '',
  buffered = 0,
  tooltip,
  onInput,
}: SliderProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const latest = useRef(value)
  latest.current = value
  const shown = drag ?? value
  const percent = max > 0 ? Math.min(100, Math.max(0, (shown / max) * 100)) : 0

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || max <= 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const next = fraction(event, event.currentTarget) * max
    setDrag(next)
    onInput(next, false)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const ratio = fraction(event, event.currentTarget)
    if (event.pointerType === 'mouse') setHover(ratio)
    if (drag !== null) {
      setDrag(ratio * max)
      onInput(ratio * max, false)
    }
  }
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (drag === null) return
    const next = fraction(event, event.currentTarget) * max
    setDrag(null)
    onInput(next, true)
  }
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const jump: Record<string, number> = {
      ArrowRight: step,
      ArrowUp: step,
      ArrowLeft: -step,
      ArrowDown: -step,
      PageUp: step * 2,
      PageDown: -step * 2,
    }
    let next: number | null = null
    if (event.key in jump) next = latest.current + (jump[event.key] as number)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = max
    if (next === null) return
    event.preventDefault()
    latest.current = Math.min(max, Math.max(0, next))
    onInput(latest.current, true)
  }

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(shown)}
      aria-valuetext={valueText}
      className={`pl-slider ${className}${drag !== null ? ' is-drag' : ''}`}
      style={
        {
          '--hx': hover !== null && ref.current ? `${hover * ref.current.clientWidth}px` : '0px',
        } as CSSProperties
      }
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => setDrag(null)}
      onPointerLeave={() => setHover(null)}
      onKeyDown={key}
    >
      <span className="mesh-bar pl-track">
        {buffered > 0 && <span className="pl-buf" style={{ width: `${buffered * 100}%` }} />}
        <MeshWindow as="span" style={{ width: `${percent}%` }} />
      </span>
      <MeshWindow as="span" className="pl-thumb" style={{ left: `${percent}%` }} />
      {tooltip && hover !== null && <span className="pl-tip">{tooltip(hover)}</span>}
    </div>
  )
}
