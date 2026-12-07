import { type CSSProperties, createElement, type ReactNode } from 'react'
import { MeshLayer } from './layer'

type Tag = 'div' | 'span' | 'p' | 'section'

interface MeshWindowProps {
  as?: Tag
  radius?: string
  className?: string
  style?: CSSProperties
  children?: ReactNode
}

export function MeshWindow({ as = 'div', radius, className = '', style, children }: MeshWindowProps) {
  return createElement(
    as,
    { className: `mesh-host ${className}`.trim(), style },
    <MeshLayer radius={radius} />,
    children,
  )
}

export function MeshProgress({ value, label }: { value: number; label: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <span
      className="mesh-bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <MeshWindow as="span" style={{ width: `${percent}%` }} />
    </span>
  )
}
