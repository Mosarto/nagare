export interface SiteShortcut {
  keys: string
  label: string
}

export interface ShortcutGroup {
  title: string
  items: readonly SiteShortcut[]
}

export const GO_TIMEOUT_MS = 1200

export const GO_TARGETS = { h: '/', a: '/animes', f: '/filmes' } as const

export type GoTarget = (typeof GO_TARGETS)[keyof typeof GO_TARGETS]

export const goTarget = (key: string): GoTarget | null =>
  Object.hasOwn(GO_TARGETS, key.toLowerCase())
    ? GO_TARGETS[key.toLowerCase() as keyof typeof GO_TARGETS]
    : null

export const SITE_SHORTCUTS: readonly ShortcutGroup[] = [
  {
    title: 'No site inteiro',
    items: [
      { keys: '/', label: 'Buscar' },
      { keys: '?', label: 'Mostrar estes atalhos' },
      { keys: 'G e depois H', label: 'Ir para o início (fora da página do vídeo)' },
      { keys: 'G e depois A', label: 'Ir para os animes (fora da página do vídeo)' },
      { keys: 'G e depois F', label: 'Ir para os filmes (fora da página do vídeo)' },
      { keys: 'Esc', label: 'Fechar janelas e menus' },
      { keys: 'F6', label: 'Ir ao botão do aviso (Desfazer)' },
    ],
  },
]

export interface ShortcutEvent {
  key: string
  ctrl: boolean
  alt: boolean
  meta: boolean
  typing: boolean
  open: boolean
  chords: boolean
}

export type ShortcutAction = { type: 'open' } | { type: 'arm' } | { type: 'go'; to: GoTarget } | null

export function shortcutAction(event: ShortcutEvent, armed: boolean): ShortcutAction {
  if (event.ctrl || event.alt || event.meta || event.typing || event.open) return null
  if (event.key === '?') return { type: 'open' }
  if (armed && event.chords) {
    const to = goTarget(event.key)
    return to ? { type: 'go', to } : null
  }
  return event.chords && event.key.toLowerCase() === 'g' ? { type: 'arm' } : null
}
