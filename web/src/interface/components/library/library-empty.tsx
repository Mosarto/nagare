import type { ReactNode } from 'react'
import { Icon, type IconName } from '../ui/icon'

export function LibraryEmpty({
  icon,
  title,
  text,
  children,
}: {
  icon: IconName
  title: string
  text: string
  children: ReactNode
}) {
  return (
    <section className="state" aria-live="polite">
      <Icon name={icon} />
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="actions">{children}</div>
    </section>
  )
}
