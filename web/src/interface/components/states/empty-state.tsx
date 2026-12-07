import type { ReactNode } from 'react'
import { Icon, type IconName } from '../ui/icon'

export function EmptyState({
  icon = 'search',
  title,
  text,
  children,
}: {
  icon?: IconName
  title: string
  text?: string
  children?: ReactNode
}) {
  return (
    <section className="state">
      <Icon name={icon} />
      <h1>{title}</h1>
      {text && <p>{text}</p>}
      {children}
    </section>
  )
}
