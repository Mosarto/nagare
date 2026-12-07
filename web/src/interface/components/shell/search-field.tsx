import { useNavigate, useRouterState } from '@tanstack/react-router'
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import {
  moveActive,
  PanelKind,
  panelKind,
  SEARCH_MAX,
  SearchStatus,
  splitMatch,
} from '../../../controllers/search'
import { AUDIO_LABEL, AUDIO_SHORT } from '../../../controllers/text'
import type { SearchHit } from '../../../models/content'
import { FailureKind } from '../../../models/failure'
import { useCountdown } from '../../hooks/countdown'
import { useSingleKeyShortcuts } from '../../hooks/shortcut-prefs'
import { MeshLayer } from '../../mesh/layer'
import '../media/media.css'
import { Icon } from '../ui/icon'
import { useRecentSearches } from './use-recent-searches'
import { useSuggestions } from './use-suggestions'

export const SEARCH_INPUT_ID = 'site-search'

type Option =
  | { key: string; kind: 'hit'; hit: SearchHit }
  | { key: string; kind: 'all' }
  | { key: string; kind: 'recent'; text: string }
  | { key: string; kind: 'clear' }

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

function Highlight({ text, query }: { text: string; query: string }) {
  return (
    <>
      {splitMatch(text, query).map((part, index) =>
        part.match ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: fragments have no identity and never reorder
          <mark key={index}>{part.text}</mark>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: fragments have no identity and never reorder
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  )
}

function Problem({
  kind,
  retryAfterSec,
  onRetry,
}: {
  kind: string
  retryAfterSec: number | null
  onRetry: () => void
}) {
  const left = useCountdown(kind === FailureKind.RateLimited ? retryAfterSec : null)
  const message =
    kind === FailureKind.RateLimited
      ? 'Muitos pedidos agora.'
      : kind === FailureKind.Unavailable
        ? 'Busca indisponível no momento.'
        : kind === FailureKind.Offline
          ? 'Sem conexão com a internet.'
          : 'Não foi possível buscar.'
  return (
    <div className="sg-note sg-problem">
      <Icon name="alert" />
      <span>
        {message}
        {kind === FailureKind.RateLimited && left > 0 ? ` Tente de novo em ${left} s.` : ''}
      </span>
      {(kind !== FailureKind.RateLimited || left === 0) && (
        <button type="button" className="sg-retry" onClick={onRetry}>
          Tentar de novo
        </button>
      )}
    </div>
  )
}

export function SearchField() {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const urlQuery = useRouterState({ select: (state) => state.location.search as { q?: unknown } })
  const fromUrl = typeof urlQuery.q === 'string' ? urlQuery.q : ''
  const [value, setValue] = useState(fromUrl)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const input = useRef<HTMLInputElement>(null)
  const uid = useId()
  const listId = `${uid}-list`
  const { recent, remember, clear } = useRecentSearches()
  const { typed, phase, failure, items, retry } = useSuggestions(value, open)
  const here = pathname === '/busca'
  const { enabled: shortcutsOn } = useSingleKeyShortcuts()

  const kind = panelKind({
    open,
    status: typed.status,
    phase,
    count: items.length,
    recent: recent.length,
  })

  const options: Option[] =
    kind === PanelKind.Recent
      ? [
          ...recent.map((text): Option => ({ key: `r-${text}`, kind: 'recent', text })),
          { key: 'clear', kind: 'clear' },
        ]
      : kind === PanelKind.Items
        ? [...items.map((hit): Option => ({ key: hit.id, kind: 'hit', hit })), { key: 'all', kind: 'all' }]
        : []
  const current = active < options.length ? active : -1
  const optionId = (index: number) => `${uid}-opt-${index}`

  useEffect(() => setValue(fromUrl), [fromUrl])

  useEffect(() => {
    if (!shortcutsOn) return
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target))
        return
      event.preventDefault()
      input.current?.focus()
      input.current?.select()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [shortcutsOn])

  const settle = () => {
    setOpen(false)
    setActive(-1)
  }

  const showResults = (text: string) => {
    if (typed.status !== SearchStatus.Ready && text === typed.text) {
      input.current?.focus()
      setOpen(true)
      return
    }
    remember(text)
    settle()
    void navigate({ to: '/busca', search: { q: text } })
  }

  const choose = (option: Option) => {
    if (option.kind === 'clear') {
      clear()
      settle()
      return
    }
    if (option.kind === 'recent') {
      setValue(option.text)
      showResults(option.text)
      return
    }
    if (option.kind === 'all') {
      showResults(typed.text)
      return
    }
    remember(typed.text)
    settle()
    setValue('')
    input.current?.blur()
    void navigate({ to: '/titulo/$id', params: { id: option.hit.id } })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        return
      }
      setActive(moveActive(current, options.length, event.key === 'ArrowDown' ? 'down' : 'up'))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = options[current]
      if (option) choose(option)
      else showResults(typed.text)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      if (kind !== PanelKind.Closed) settle()
      else setValue('')
    } else if (event.key === 'Tab') {
      settle()
    }
  }

  const note =
    kind === PanelKind.Items
      ? `${items.length} ${items.length === 1 ? 'sugestão' : 'sugestões'}`
      : kind === PanelKind.Empty
        ? 'Nada encontrado'
        : kind === PanelKind.Loading
          ? 'Buscando…'
          : kind === PanelKind.Recent
            ? 'Buscas recentes'
            : ''

  return (
    <div className="sg-host" data-here={here || undefined}>
      <form
        role="search"
        className="search"
        aria-current={here ? 'page' : undefined}
        onSubmit={(event) => event.preventDefault()}
      >
        <span className={here ? 'sg-mark mesh-host' : 'sg-mark'}>
          {here && <MeshLayer />}
          <Icon name="search" />
        </span>
        <input
          ref={input}
          id={SEARCH_INPUT_ID}
          type="search"
          name="q"
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={current >= 0 ? optionId(current) : undefined}
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onFocus={() => setOpen(true)}
          onBlur={settle}
          onKeyDown={onKeyDown}
          placeholder="Buscar animes e filmes…"
          aria-label="Buscar animes e filmes"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          maxLength={SEARCH_MAX}
        />
        {value && (
          <button
            type="button"
            className="sg-x"
            aria-label="Limpar busca"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setValue('')
              setActive(-1)
              input.current?.focus()
            }}
          >
            <Icon name="close" />
          </button>
        )}
      </form>
      <div className="sr" role="status" aria-live="polite">
        {note}
      </div>
      {kind !== PanelKind.Closed && (
        // biome-ignore lint/a11y/noStaticElementInteractions: keeps focus in the field while the pointer picks an option
        <div className="sg" onMouseDown={(event) => event.preventDefault()}>
          {kind === PanelKind.Recent && <p className="sg-head">Buscas recentes</p>}
          {kind === PanelKind.Hint && <p className="sg-note">Digite pelo menos 2 letras para buscar.</p>}
          {kind === PanelKind.Loading && (
            <p className="sg-note sg-loading">
              <span className="sg-dots" aria-hidden="true" />
              Buscando…
            </p>
          )}
          {kind === PanelKind.Empty && (
            <p className="sg-note">
              Nada encontrado para «{typed.text}». Confira a grafia ou use só parte do nome.
            </p>
          )}
          {kind === PanelKind.Problem && failure && (
            <Problem kind={failure.kind} retryAfterSec={failure.retryAfterSec} onRetry={retry} />
          )}
          {options.length > 0 && (
            <div role="listbox" id={listId} aria-label="Sugestões de busca" className="sg-list">
              {options.map((option, index) => {
                const on = index === current
                return (
                  // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/useFocusableInteractive: options are driven by the field through aria-activedescendant
                  <div
                    key={option.key}
                    id={optionId(index)}
                    role="option"
                    aria-selected={on}
                    className={`sg-opt sg-${option.kind}`}
                    data-on={on || undefined}
                    onMouseMove={() => on || setActive(index)}
                    onClick={() => choose(option)}
                  >
                    {on && <MeshLayer radius="0.75rem" />}
                    {option.kind === 'hit' && (
                      <>
                        <span className="sg-thumb">
                          {option.hit.image && (
                            <img
                              src={option.hit.image}
                              alt=""
                              width={40}
                              height={60}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                            />
                          )}
                        </span>
                        <span className="sg-text">
                          <span className="sg-title">
                            <Highlight text={option.hit.title ?? option.hit.name} query={typed.text} />
                          </span>
                          <span className="sg-sub">
                            {option.hit.audio && (
                              <i className="aud" title={AUDIO_LABEL[option.hit.audio]}>
                                {AUDIO_SHORT[option.hit.audio]}
                              </i>
                            )}
                            {option.hit.format === 'movie' ? 'Filme' : 'Série'}
                          </span>
                        </span>
                      </>
                    )}
                    {option.kind === 'all' && (
                      <>
                        <span className={on ? 'sg-ico' : 'sg-ico mesh-host'}>
                          {!on && <MeshLayer />}
                          <Icon name="arrow" />
                        </span>
                        <span className="sg-text">
                          <span className="sg-title">Ver todos os resultados para «{typed.text}»</span>
                        </span>
                      </>
                    )}
                    {option.kind === 'recent' && (
                      <>
                        <span className="sg-ico plain">
                          <Icon name="clock" />
                        </span>
                        <span className="sg-text">
                          <span className="sg-title">{option.text}</span>
                        </span>
                      </>
                    )}
                    {option.kind === 'clear' && (
                      <>
                        <span className="sg-ico plain">
                          <Icon name="trash" />
                        </span>
                        <span className="sg-text">
                          <span className="sg-title">Limpar buscas recentes</span>
                        </span>
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
