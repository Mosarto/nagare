import { useEffect, useState } from 'react'
import { router } from './router'

const SETTLE_MS = 5000
const ANNOUNCE_DELAY_MS = 350

const samePlace = (from: string, to: string): boolean => {
  try {
    return decodeURIComponent(from) === decodeURIComponent(to)
  } catch {
    return from === to
  }
}

function moveFocus(main: HTMLElement): boolean {
  const heading = main.querySelector<HTMLElement>('h1')
  const target = heading ?? main
  if (!target.hasAttribute('tabindex')) target.tabIndex = -1
  target.focus({ preventScroll: true })
  return heading !== null
}

const lostFocus = (main: HTMLElement): boolean => {
  const active = document.activeElement
  return !active || active === document.body || active === main || !document.contains(active)
}

export function RouteEffects() {
  const [message, setMessage] = useState('')

  useEffect(() => {
    let stop: (() => void) | null = null
    const off = router.subscribe('onResolved', (event) => {
      if (!event.fromLocation || !event.pathChanged) return
      if (samePlace(event.fromLocation.pathname, event.toLocation.pathname)) return
      stop?.()
      const main = document.getElementById('main')
      if (!main) return
      let announced = 0
      const announce = () => {
        window.clearTimeout(announced)
        announced = window.setTimeout(() => {
          const name = main.querySelector('h1')?.textContent?.trim() || document.title
          setMessage('')
          window.setTimeout(() => setMessage(`Página: ${name}`), 50)
        }, ANNOUNCE_DELAY_MS)
      }
      let found = moveFocus(main)
      if (found) announce()
      const observer = new MutationObserver(() => {
        if (!lostFocus(main) && found) return
        const had = found
        found = moveFocus(main) || found
        if (found && !had) announce()
      })
      observer.observe(main, { childList: true, subtree: true })
      const end = () => {
        observer.disconnect()
        window.clearTimeout(timer)
        window.removeEventListener('pointerdown', end, true)
        window.removeEventListener('keydown', end, true)
        stop = null
      }
      const timer = window.setTimeout(end, SETTLE_MS)
      window.addEventListener('pointerdown', end, true)
      window.addEventListener('keydown', end, true)
      stop = end
    })
    return () => {
      off()
      stop?.()
    }
  }, [])

  return (
    <div className="sr" role="status" aria-live="polite">
      {message}
    </div>
  )
}
