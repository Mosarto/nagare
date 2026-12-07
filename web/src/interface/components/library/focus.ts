const KEY = 'data-fk'
const FRAMES = 40
const STOPS = 'a[href], button'

const keyOf = (item: Element | null | undefined): string | null =>
  item?.getAttribute(KEY) ?? item?.querySelector(`[${KEY}]`)?.getAttribute(KEY) ?? null

const byKey = (key: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[${KEY}="${CSS.escape(key)}"]`)

function focusOf(item: HTMLElement | null): boolean {
  const stop = item?.matches(STOPS) ? item : item?.querySelector<HTMLElement>(STOPS)
  if (!stop) return false
  stop.focus()
  return true
}

function focusFallback(): void {
  const action = document.querySelector<HTMLElement>(
    '#main .state .actions a[href], #main .state .actions button',
  )
  const heading = document.querySelector<HTMLElement>('#main h1')
  const target = action ?? heading ?? document.getElementById('main')
  if (target && !target.matches(STOPS) && !target.hasAttribute('tabindex')) target.tabIndex = -1
  target?.focus({ preventScroll: true })
}

function whenReady(ready: () => boolean, then: () => void, left = FRAMES): void {
  if (ready() || left <= 0) {
    then()
    return
  }
  requestAnimationFrame(() => whenReady(ready, then, left - 1))
}

export function keepFocusNear(from: HTMLElement): void {
  const item = from.closest('li')
  const key = keyOf(item?.nextElementSibling) ?? keyOf(item?.previousElementSibling)
  requestAnimationFrame(() =>
    whenReady(
      () => !from.isConnected,
      () => {
        if (!(key && focusOf(byKey(key)))) focusFallback()
      },
    ),
  )
}

export function focusRestored(key: string): void {
  requestAnimationFrame(() =>
    whenReady(
      () => byKey(key) !== null,
      () => focusOf(byKey(key)),
    ),
  )
}

export const focusKey = (key: string): Record<typeof KEY, string> => ({ [KEY]: key })
