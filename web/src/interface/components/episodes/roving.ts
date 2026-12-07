import { rovingTarget } from '../../../controllers/roving'

const known = new WeakSet<HTMLElement>()
const queued = new WeakSet<HTMLElement>()
const stops = new WeakMap<HTMLElement, HTMLElement>()

const linksOf = (list: HTMLElement): HTMLAnchorElement[] => [
  ...list.querySelectorAll<HTMLAnchorElement>(':scope > li > a'),
]

function apply(list: HTMLElement) {
  const links = linksOf(list)
  const kept = stops.get(list)
  const stop =
    (kept && links.includes(kept as HTMLAnchorElement) ? kept : undefined) ??
    links.find((link) => link.getAttribute('aria-current') !== null) ??
    links[0]
  for (const link of links) link.tabIndex = link === stop ? 0 : -1
}

const columnsOf = (links: readonly HTMLElement[]): number => {
  const top = links[0]?.offsetTop
  return Math.max(1, links.filter((link) => link.offsetTop === top).length)
}

function listen(list: HTMLElement) {
  if (known.has(list)) return
  known.add(list)
  list.addEventListener('focusin', (event) => {
    const link = (event.target as HTMLElement).closest<HTMLElement>('a')
    if (!link || link.parentElement?.parentElement !== list) return
    stops.set(list, link)
    apply(list)
  })
  list.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
    const links = linksOf(list)
    const index = links.indexOf((event.target as HTMLElement).closest('a') as HTMLAnchorElement)
    if (index < 0) return
    const next = rovingTarget(event.key, index, links.length, columnsOf(links))
    if (next === null) return
    event.preventDefault()
    if (next !== index) links[next]?.focus()
  })
}

export function rove(item: HTMLElement | null) {
  const list = item?.closest<HTMLElement>('ul')
  if (!list) return
  listen(list)
  if (queued.has(list)) return
  queued.add(list)
  queueMicrotask(() => {
    queued.delete(list)
    if (list.isConnected) apply(list)
  })
}
