import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { MeshLayer } from '../../mesh/layer'

export interface ToastAction {
  label: string
  onClick: () => void
}

interface ToastItem {
  id: number
  text: string
  action?: ToastAction
}

const TOAST_MS = 4000
const ACTION_MS = 8000
const RESUME_MIN_MS = 2500
type Show = (text: string, action?: ToastAction) => void
const ToastContext = createContext<Show>(() => undefined)

function ToastView({ item, onDrop }: { item: ToastItem; onDrop: (id: number) => void }) {
  const [held, setHeld] = useState(false)
  const remaining = useRef(item.action ? ACTION_MS : TOAST_MS)
  const pointer = useRef(false)
  const focus = useRef(false)
  const sync = () => setHeld(pointer.current || focus.current)

  useEffect(() => {
    if (held) return
    const started = Date.now()
    const timer = setTimeout(() => onDrop(item.id), remaining.current)
    return () => {
      clearTimeout(timer)
      remaining.current = Math.max(RESUME_MIN_MS, remaining.current - (Date.now() - started))
    }
  }, [held, item.id, onDrop])

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover and focus only pause the timer; Escape dismisses
    <div
      className="toast"
      onPointerEnter={() => {
        pointer.current = true
        sync()
      }}
      onPointerLeave={() => {
        pointer.current = false
        sync()
      }}
      onFocus={() => {
        focus.current = true
        sync()
      }}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
        focus.current = false
        sync()
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        onDrop(item.id)
      }}
    >
      <span aria-hidden className="toast-dot mesh-host">
        <MeshLayer radius="50%" />
      </span>
      {item.text}
      {item.action && <span className="sr"> Tecle F6 para ir a {item.action.label}.</span>}
      {item.action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            item.action?.onClick()
            onDrop(item.id)
          }}
        >
          {item.action.label}
        </button>
      )}
    </div>
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const region = useRef<HTMLDivElement>(null)
  const origin = useRef<HTMLElement | null>(null)

  const drop = useCallback((id: number) => {
    const inside = region.current?.contains(document.activeElement)
    if (inside) {
      const back = origin.current
      origin.current = null
      requestAnimationFrame(() =>
        (back?.isConnected ? back : document.getElementById('main'))?.focus({ preventScroll: true }),
      )
    }
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  const show = useCallback<Show>((text, action) => {
    const id = Date.now() + Math.random()
    setItems((current) => [...current, { id, text, action }])
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'F6' || event.altKey || event.ctrlKey || event.metaKey) return
      const actions = region.current?.querySelectorAll<HTMLElement>('.toast-action')
      const target = actions?.item(actions.length - 1)
      if (!target) return
      event.preventDefault()
      if (!region.current?.contains(document.activeElement))
        origin.current = document.activeElement as HTMLElement | null
      target.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div ref={region} className="toasts" role="status" aria-live="polite">
        {items.map((item) => (
          <ToastView key={item.id} item={item} onDrop={drop} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
