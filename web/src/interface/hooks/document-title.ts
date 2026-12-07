import { useEffect } from 'react'

const BASE = 'Nagare'
export const DEFAULT_DESCRIPTION = 'Nagare: animes e filmes para assistir sem pressa.'
export const PAGE_COLOR = '#040714'
const DESCRIPTION_MAX = 155

interface PageMeta {
  description?: string | null
  themeColor?: string
}

function setMeta(name: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.name = name
    document.head.append(element)
  }
  if (element.content !== content) element.content = content
}

export const clip = (text: string, max = DESCRIPTION_MAX): string => {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`
}

export function useDocumentTitle(title: string | null | undefined, meta?: PageMeta): void {
  const description = meta?.description ? clip(meta.description) : DEFAULT_DESCRIPTION
  const themeColor = meta?.themeColor ?? PAGE_COLOR
  useEffect(() => {
    document.title = title ? `${title} · ${BASE}` : BASE
    setMeta('description', description)
    setMeta('theme-color', themeColor)
    document.head
      .querySelector('meta[property="og:title"]')
      ?.setAttribute('content', title ? `${title} · ${BASE}` : BASE)
    document.head.querySelector('meta[property="og:description"]')?.setAttribute('content', description)
  }, [title, description, themeColor])
}
