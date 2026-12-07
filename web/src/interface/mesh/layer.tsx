import { useEffect, useRef } from 'react'
import { type MeshState, notify, useMesh } from './context'

function MeshScreen({ mesh }: { mesh: MeshState }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { control, size } = mesh

  useEffect(() => {
    const canvas = ref.current
    const host = canvas?.parentElement?.parentElement
    if (!canvas || !host) return
    control.canvases.add(canvas)
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) control.visible.add(host)
      else control.visible.delete(host)
      notify(control)
    })
    observer.observe(host)
    return () => {
      observer.disconnect()
      control.canvases.delete(canvas)
      control.visible.delete(host)
      notify(control)
    }
  }, [control])

  // biome-ignore lint/correctness/useExhaustiveDependencies: a resized canvas is blank and must be repainted
  useEffect(() => notify(control), [control, size.w, size.h])

  return (
    <>
      <canvas ref={ref} className="mesh-canvas" width={size.w || 1} height={size.h || 1} />
      <span
        className="mesh-grain"
        style={{ backgroundImage: mesh.grain ? `url(${mesh.grain})` : undefined, opacity: mesh.grainAlpha }}
      />
    </>
  )
}

export function MeshLayer({ radius = '62.4375rem' }: { radius?: string }) {
  const mesh = useMesh()
  return (
    <span aria-hidden className="mesh-layer" style={{ clipPath: `inset(0 round ${radius})` }}>
      {mesh && <MeshScreen mesh={mesh} />}
    </span>
  )
}
