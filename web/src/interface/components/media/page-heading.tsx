import { useEffect, useRef } from 'react'
import { MeshLayer } from '../../mesh/layer'
import { MeshText } from '../../mesh/text'

export function PageHeading({ title, pageKey }: { title: string; pageKey: unknown }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const seen = useRef(pageKey)

  useEffect(() => {
    if (Object.is(seen.current, pageKey)) return
    seen.current = pageKey
    window.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
  }, [pageKey])

  return (
    <header className="page-head">
      <h1 ref={heading} tabIndex={-1} className="page-title">
        <MeshText>{title}</MeshText>
      </h1>
      <span aria-hidden className="title-rule mesh-host">
        <MeshLayer />
      </span>
    </header>
  )
}
