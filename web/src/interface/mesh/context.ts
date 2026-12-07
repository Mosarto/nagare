import { createContext, useContext } from 'react'

export interface MeshControl {
  canvases: Set<HTMLCanvasElement>
  visible: Set<Element>
  visibleText: Set<Element>
  listeners: Set<() => void>
}

export interface MeshState {
  size: { w: number; h: number }
  grain: string
  grainAlpha: number
  control: MeshControl
}

export const MeshContext = createContext<MeshState | null>(null)

export const useMesh = () => useContext(MeshContext)

export const notify = (control: MeshControl) => {
  for (const listener of control.listeners) listener()
}
