import { useNavigate } from '@tanstack/react-router'
import type { MouseEvent, ReactNode } from 'react'

export function BrandLink({
  className,
  children,
  orphan = false,
}: {
  className: string
  children: ReactNode
  orphan?: boolean
}) {
  const navigate = useNavigate()
  const go = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    void navigate({ to: '/' })
  }
  return (
    <a
      href="/"
      className={className}
      aria-label="Nagare, ir para o início"
      data-tip="Início"
      data-orphan={orphan || undefined}
      onClick={go}
    >
      {children}
    </a>
  )
}
