import { useQueryClient } from '@tanstack/react-query'
import { type FocusEvent, type PointerEvent, useEffect, useRef } from 'react'
import {
  blockPrefetch,
  canPrefetch,
  finishPrefetch,
  IDLE_PREFETCH,
  isFresh,
  PREFETCH_DWELL_MS,
  startPrefetch,
} from '../../controllers/prefetch'
import { FailureKind } from '../../models/failure'
import { useComponents } from '../context'
import { asFailure } from '../failure'
import { STALE } from '../query-client'
import { titleQuery } from './content'

let limiter = IDLE_PREFETCH

const savingData = (): boolean =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true

export function usePrefetchIntent(id: string) {
  const components = useComponents()
  const client = useQueryClient()
  const timer = useRef(0)
  const cancel = () => window.clearTimeout(timer.current)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const run = () => {
    const now = Date.now()
    const options = titleQuery(id, components)
    const state = client.getQueryState(options.queryKey)
    if (savingData() || state?.fetchStatus === 'fetching') return
    if (isFresh(state?.dataUpdatedAt ?? 0, now, STALE.title)) return
    if (!canPrefetch(limiter, now)) return
    limiter = startPrefetch(limiter, now)
    client
      .fetchQuery(options)
      .catch((error: unknown) => {
        const failure = asFailure(error)
        if (failure.kind === FailureKind.RateLimited || failure.kind === FailureKind.Unavailable)
          limiter = blockPrefetch(limiter, Date.now(), (failure.retryAfterSec ?? 60) * 1000)
      })
      .finally(() => {
        limiter = finishPrefetch(limiter)
      })
  }

  const arm = () => {
    cancel()
    timer.current = window.setTimeout(run, PREFETCH_DWELL_MS)
  }

  return {
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') arm()
    },
    onPointerLeave: cancel,
    onFocus: (event: FocusEvent<HTMLElement>) => {
      if (event.currentTarget.matches(':focus-visible')) arm()
    },
    onBlur: cancel,
  }
}
