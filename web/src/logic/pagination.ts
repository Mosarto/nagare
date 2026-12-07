export type PageItem = number | 'gap'

export const clampPage = (page: number, lastPage: number): number =>
  Math.min(Math.max(1, Math.trunc(page) || 1), Math.max(1, lastPage))

export function pageWindow(page: number, lastPage: number, radius = 1): PageItem[] {
  const last = Math.max(1, lastPage)
  const current = clampPage(page, last)
  const wanted = new Set<number>([1, last])
  for (let p = current - radius; p <= current + radius; p++) if (p >= 1 && p <= last) wanted.add(p)
  const sorted = [...wanted].sort((a, b) => a - b)
  const items: PageItem[] = []
  let previous = 0
  for (const p of sorted) {
    if (previous && p - previous === 2) items.push(previous + 1)
    else if (previous && p - previous > 2) items.push('gap')
    items.push(p)
    previous = p
  }
  return items
}
