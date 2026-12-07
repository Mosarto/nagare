import type { ReactNode } from 'react'
import { MeshLayer } from '../../mesh/layer'

export function Kicker({ children }: { children: ReactNode }) {
  return (
    <span className="kicker hero-kicker">
      <span aria-hidden className="kicker-dash mesh-host">
        <MeshLayer />
      </span>
      {children}
    </span>
  )
}
