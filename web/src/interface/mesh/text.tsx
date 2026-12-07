import { type ReactNode, useEffect, useRef } from 'react'
import { notify, useMesh } from './context'

export function MeshText({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const control = useMesh()?.control

  useEffect(() => {
    const element = ref.current
    if (!element || !control) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) control.visibleText.add(element)
      else control.visibleText.delete(element)
      notify(control)
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      control.visibleText.delete(element)
      notify(control)
    }
  }, [control])

  return (
    <span ref={ref} className={`mesh-text ${className}`.trim()}>
      {children}
    </span>
  )
}
