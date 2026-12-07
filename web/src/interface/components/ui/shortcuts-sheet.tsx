import { useEffect, useId, useRef } from 'react'
import { SHORTCUTS } from '../../../controllers/player-rules'
import {
  GO_TIMEOUT_MS,
  type ShortcutGroup,
  SITE_SHORTCUTS,
  shortcutAction,
} from '../../../controllers/shortcuts'
import { useSingleKeyShortcuts } from '../../hooks/shortcut-prefs'
import { Icon } from './icon'
import './shortcuts-sheet.css'

export const OPEN_SHORTCUTS_EVENT = 'nagare:open-shortcuts'

const TYPING_TAGS = ['INPUT', 'TEXTAREA', 'SELECT']

const isTyping = (target: EventTarget | null): boolean => {
  const element = target as HTMLElement | null
  return Boolean(element?.tagName && (element.isContentEditable || TYPING_TAGS.includes(element.tagName)))
}

const GROUPS: readonly ShortcutGroup[] = [
  ...SITE_SHORTCUTS,
  { title: 'No player de vídeo', items: SHORTCUTS },
]

export function ShortcutsSheet({ onGo }: { onGo: (to: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const headingId = useId()
  const { enabled } = useSingleKeyShortcuts()

  useEffect(() => {
    const open = () => {
      if (dialog.current && !dialog.current.open) dialog.current.showModal()
    }
    window.addEventListener(OPEN_SHORTCUTS_EVENT, open)
    return () => window.removeEventListener(OPEN_SHORTCUTS_EVENT, open)
  }, [])

  useEffect(() => {
    if (!enabled) return
    let armedUntil = 0
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.key === 'Shift') return
      const action = shortcutAction(
        {
          key: event.key,
          ctrl: event.ctrlKey,
          alt: event.altKey,
          meta: event.metaKey,
          typing: isTyping(event.target),
          open: dialog.current?.open === true,
          chords: !window.location.pathname.startsWith('/assistir/'),
        },
        Date.now() < armedUntil,
      )
      armedUntil = 0
      if (!action) return
      if (action.type === 'arm') armedUntil = Date.now() + GO_TIMEOUT_MS
      else if (action.type === 'open') {
        event.preventDefault()
        dialog.current?.showModal()
      } else {
        event.preventDefault()
        onGo(action.to)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onGo, enabled])

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape already closes a modal dialog; the click only handles the backdrop
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby={headingId}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
    >
      <div className="sheet-head">
        <h2 id={headingId} className="stamp">
          Atalhos do teclado
        </h2>
        <button type="button" className="ibtn" aria-label="Fechar" onClick={() => dialog.current?.close()}>
          <Icon name="close" />
        </button>
      </div>
      {!enabled && (
        <p className="sheet-off" role="status">
          Os atalhos de uma tecla estão desligados. Para usá-los, ligue em{' '}
          <a
            href="/configuracoes"
            onClick={(event) => {
              event.preventDefault()
              dialog.current?.close()
              onGo('/configuracoes')
            }}
          >
            Configurações
          </a>
          .
        </p>
      )}
      {GROUPS.map((group) => (
        <section key={group.title} aria-label={group.title}>
          <h3 className="sheet-sub">{group.title}</h3>
          <dl className="sheet-keys">
            {group.items.map((item) => (
              <div key={item.keys}>
                <dt>
                  <kbd>{item.keys}</kbd>
                </dt>
                <dd>{item.label}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </dialog>
  )
}
