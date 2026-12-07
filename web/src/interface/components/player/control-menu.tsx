import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { MeshLayer } from '../../mesh/layer'
import { PlayerIcon } from './icons'

export interface MenuItem {
  id: string
  label: string
  role: 'menuitem' | 'menuitemradio' | 'menuitemcheckbox'
  checked?: boolean
  hint?: string
  submenu?: boolean
  keepOpen?: boolean
  onSelect: () => void
}

interface ControlMenuProps {
  id: string
  open: boolean
  onOpenChange: (open: boolean) => void
  label: string
  trigger: ReactNode
  triggerClass?: string
  title: string
  items?: MenuItem[]
  content?: ReactNode
  onBack?: () => void
}

export function ControlMenu({
  id,
  open,
  onOpenChange,
  label,
  trigger,
  triggerClass = '',
  title,
  items,
  content,
  onBack,
}: ControlMenuProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [rove, setRove] = useState(0)

  // biome-ignore lint/correctness/useExhaustiveDependencies: focus the checked item whenever the open menu changes view
  useEffect(() => {
    if (!open) return
    const nodes = panel.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]')
    const target =
      panel.current?.querySelector<HTMLElement>('[aria-checked="true"]') ?? nodes?.[onBack ? 1 : 0]
    if (nodes && target) setRove(Math.max(0, [...nodes].indexOf(target)))
    ;(target ?? panel.current)?.focus()
  }, [open, title])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(event.target as Node)) onOpenChange(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open, onOpenChange])

  const close = () => {
    onOpenChange(false)
    button.current?.focus()
  }

  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const nodes = [...(panel.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
    const at = nodes.indexOf(document.activeElement as HTMLElement)
    const go = (index: number) => {
      event.preventDefault()
      const to = (index + nodes.length) % nodes.length
      setRove(to)
      nodes[to]?.focus()
    }
    event.stopPropagation()
    if (event.key === 'ArrowDown') go(at + 1)
    else if (event.key === 'ArrowUp') go(at - 1)
    else if (event.key === 'Home') go(0)
    else if (event.key === 'End') go(nodes.length - 1)
    else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'ArrowLeft' && onBack) {
      event.preventDefault()
      onBack()
    } else if (event.key === 'Tab') {
      button.current?.focus()
      onOpenChange(false)
    }
  }

  return (
    <div ref={wrap} className="pl-menu-wrap">
      <button
        ref={button}
        type="button"
        className={`pl-btn ${triggerClass}`}
        aria-label={label}
        data-tip={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => onOpenChange(!open)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault()
            event.stopPropagation()
            onOpenChange(true)
          }
        }}
      >
        {trigger}
      </button>
      {open && items && (
        <div
          ref={panel}
          id={`${id}-panel`}
          role="menu"
          aria-label={title}
          tabIndex={-1}
          className="pl-menu"
          onKeyDown={keys}
        >
          {onBack && (
            <button
              type="button"
              role="menuitem"
              tabIndex={rove === 0 ? 0 : -1}
              className="pl-menu-head"
              onClick={onBack}
            >
              <PlayerIcon name="chevronBack" />
              {title}
            </button>
          )}
          {!onBack && <p className="pl-menu-title">{title}</p>}
          {items.map((item, position) => (
            <button
              key={item.id}
              type="button"
              role={item.role}
              tabIndex={rove === position + (onBack ? 1 : 0) ? 0 : -1}
              {...(item.role === 'menuitem' ? {} : { 'aria-checked': item.checked === true })}
              className={`pl-item${item.checked ? ' is-on mesh-host' : ''}`}
              onClick={() => {
                item.onSelect()
                if (!item.keepOpen) close()
              }}
            >
              {item.checked && <MeshLayer radius="0.5rem" />}
              <span className="pl-item-check">{item.checked && <PlayerIcon name="check" />}</span>
              <span className="pl-item-label">{item.label}</span>
              {item.hint && <span className="pl-item-hint">{item.hint}</span>}
              {item.submenu && <PlayerIcon name="chevron" />}
            </button>
          ))}
        </div>
      )}
      {open && !items && (
        <div
          ref={panel}
          id={`${id}-panel`}
          role="dialog"
          aria-label={title}
          tabIndex={-1}
          className="pl-menu"
          onKeyDown={keys}
        >
          {onBack && (
            <button type="button" role="menuitem" className="pl-menu-head" onClick={onBack}>
              <PlayerIcon name="chevronBack" />
              {title}
            </button>
          )}
          {content}
        </div>
      )}
    </div>
  )
}
