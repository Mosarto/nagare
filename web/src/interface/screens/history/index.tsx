import { Link } from '@tanstack/react-router'
import { useId, useMemo } from 'react'
import { spokenCode } from '../../../controllers/episode-heading'
import {
  buildHistoryItem,
  dayEntryIds,
  describeClock,
  describeDay,
  describeRemaining,
  groupHistory,
  type HistoryItem,
} from '../../../controllers/library'
import type { RemovedHistory } from '../../../models/tracking'
import { ConfirmClear } from '../../components/library/confirm-clear'
import { focusKey, focusRestored, keepFocusNear } from '../../components/library/focus'
import { LibraryEmpty } from '../../components/library/library-empty'
import { ArtImage } from '../../components/media/art-image'
import { PageHeading } from '../../components/media/page-heading'
import { Button, ButtonLink } from '../../components/ui/button'
import { Icon } from '../../components/ui/icon'
import { useToast } from '../../components/ui/toast'
import { useDocumentTitle } from '../../hooks/document-title'
import { useLibraryTitles } from '../../hooks/library'
import { takeWatched, useClearWatched, useForgetMany, useRestoreWatched } from '../../hooks/tracking'
import { MeshProgress } from '../../mesh/window'
import '../../components/library/library.css'

function Row({
  item,
  onRemove,
}: {
  item: HistoryItem
  onRemove: (item: HistoryItem, button: HTMLElement) => void
}) {
  const left = describeRemaining(item.remainingSec)
  const state = item.finished ? 'Concluído' : left
  const label = [item.series, spokenCode(item.code), item.episode, state].filter(Boolean).join(', ')
  return (
    <li className="hist-row" {...focusKey(item.entry.id)}>
      <Link
        to="/assistir/$id"
        params={{ id: item.entry.id }}
        state={{ ...(item.seriesId ? { series: item.seriesId } : {}), play: true }}
        className="hist-link"
        aria-label={label}
      >
        <span className={`hist-thumb${item.art === 'cover' ? ' is-cover' : ''}`}>
          <span className={item.art === 'cover' ? 'poster' : 'poster wide'}>
            <ArtImage
              src={item.image}
              width={item.art === 'cover' ? 200 : 320}
              height={item.art === 'cover' ? 300 : 180}
            />
            {!item.finished && item.ratio > 0 && (
              <MeshProgress value={item.ratio} label="Progresso assistido" />
            )}
          </span>
        </span>
        <span className="hist-text">
          <b title={item.series}>{item.series}</b>
          <span className="cc-ep">
            {item.code && <span className="cc-code">{item.code}</span>}
            {item.episode && (
              <span className="cc-name" title={item.episode}>
                {item.episode}
              </span>
            )}
          </span>
          {state && (
            <span className="hist-state">
              {item.finished && <Icon name="check" />}
              {state}
            </span>
          )}
        </span>
        <time className="hist-time" dateTime={new Date(item.entry.watchedAt).toISOString()}>
          {describeClock(item.entry.watchedAt)}
        </time>
      </Link>
      <button
        type="button"
        className="ibtn"
        aria-label={`Remover ${item.series} do histórico`}
        title="Remover do histórico"
        onClick={(event) => onRemove(item, event.currentTarget)}
      >
        <Icon name="trash" />
      </button>
    </li>
  )
}

function Day({
  label,
  count,
  children,
  onClear,
}: {
  label: string
  count: number
  children: React.ReactNode
  onClear: () => void
}) {
  const headingId = useId()
  return (
    <section className="hist-day" aria-labelledby={headingId}>
      <div className="hist-head">
        <h2 id={headingId}>
          {label} <span className="hist-n">{count === 1 ? '1 episódio' : `${count} episódios`}</span>
        </h2>
        <Button small onClick={onClear} aria-label={`Limpar ${label}`}>
          Limpar dia
        </Button>
      </div>
      <ul className="hist-list">{children}</ul>
    </section>
  )
}

export default function HistoryScreen() {
  useDocumentTitle('Histórico')
  const { tracking, titles } = useLibraryTitles()
  const forget = useForgetMany()
  const restore = useRestoreWatched()
  const clearAll = useClearWatched()
  const toast = useToast()
  const undo = (text: string, restore: () => void) => toast(text, { label: 'Desfazer', onClick: restore })
  const now = Date.now()
  const groups = useMemo(() => groupHistory(tracking, now), [tracking, now])
  const total = tracking.history.length

  const take = (ids: string[], text: string) => {
    const removed: RemovedHistory = takeWatched(tracking, ids)
    forget(ids)
    undo(text, () => {
      restore(removed)
      if (ids.length === 1 && ids[0]) focusRestored(ids[0])
    })
  }

  return (
    <>
      <PageHeading title="Histórico" pageKey="history" />
      {total === 0 ? (
        <LibraryEmpty
          icon="clock"
          title="Nada assistido ainda"
          text="Os episódios que você assistir aparecem aqui, organizados por dia, e ficam só neste aparelho."
        >
          <ButtonLink variant="mesh" to="/animes">
            <Icon name="tv" />
            Explorar animes
          </ButtonLink>
          <ButtonLink to="/generos">Ver gêneros</ButtonLink>
        </LibraryEmpty>
      ) : (
        <>
          <div className="lib-bar">
            <p className="lib-count" aria-live="polite">
              {total === 1 ? '1 episódio' : `${total} episódios`} no histórico
            </p>
            <ConfirmClear
              label="Limpar histórico"
              question="Apagar todo o histórico?"
              confirmLabel="Apagar tudo"
              onConfirm={() => {
                const removed = takeWatched(
                  tracking,
                  tracking.history.map((entry) => entry.id),
                )
                clearAll(undefined)
                undo('Histórico apagado.', () => restore(removed))
              }}
            />
          </div>
          {groups.map((group) => (
            <Day
              key={group.key}
              label={describeDay(group, now)}
              count={group.entries.length}
              onClear={() => take(dayEntryIds(group), `${describeDay(group, now)} saiu do histórico.`)}
            >
              {group.entries.map((entry) => (
                <Row
                  key={entry.id}
                  item={buildHistoryItem(entry, tracking, titles)}
                  onRemove={(item, button) => {
                    keepFocusNear(button)
                    take([item.entry.id], `${item.series} saiu do histórico.`)
                  }}
                />
              ))}
            </Day>
          ))}
        </>
      )}
    </>
  )
}
