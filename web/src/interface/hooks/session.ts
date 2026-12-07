import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'
import {
  loginUser,
  logoutUser,
  registerUser,
  renewSession,
  restoreSession,
  sessionNeedsRenewal,
  sessionRenewalDelay,
  watchRemoteSignOut,
} from '../../controllers/auth'
import type { Credentials, User } from '../../models/user'
import { useComponents } from '../context'
import { originOrHome } from '../lib/origin'
import { STALE } from '../query-client'
import { unwrap } from './content'

const SESSION_KEY = ['session'] as const
const ACCOUNT_KEY = ['account'] as const
const RETRY_MS = 30_000

export function useSession() {
  const components = useComponents()
  const query = useQuery({
    queryKey: SESSION_KEY,
    queryFn: async () => unwrap(await restoreSession(components)),
    staleTime: STALE.session,
    gcTime: Number.POSITIVE_INFINITY,
    retry: false,
  })
  return { user: query.data ?? null, loading: query.isPending }
}

export function useSessionRenewal() {
  const components = useComponents()
  const client = useQueryClient()
  const { user } = useSession()
  const signedIn = user !== null

  useEffect(() => {
    if (!signedIn) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let alive = true

    const plan = (delay: number | null) => {
      clearTimeout(timer)
      if (alive && delay !== null) timer = setTimeout(() => void renew(), delay)
    }

    const renew = async () => {
      const result = await renewSession(components)
      if (!alive) return
      if (!result.ok) return plan(RETRY_MS)
      client.setQueryData(SESSION_KEY, result.value)
      plan(sessionRenewalDelay(components))
    }

    const onVisible = () => {
      if (!document.hidden && sessionNeedsRenewal(components)) void renew()
    }

    plan(sessionRenewalDelay(components))
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [signedIn, components, client])
}

export function useRemoteSignOut() {
  const components = useComponents()
  const client = useQueryClient()
  useEffect(
    () =>
      watchRemoteSignOut(() => {
        client.setQueryData(SESSION_KEY, null)
        client.removeQueries({ queryKey: ACCOUNT_KEY })
      }, components),
    [components, client],
  )
}

function useEnter(start: typeof loginUser) {
  const components = useComponents()
  const client = useQueryClient()
  return useMutation({
    retry: false,
    mutationFn: async (credentials: Credentials) => unwrap(await start(credentials, components)),
    onSuccess: (user: User) => client.setQueryData(SESSION_KEY, user),
  })
}

export const useLogin = () => useEnter(loginUser)
export const useRegister = () => useEnter(registerUser)

export function useLogout() {
  const components = useComponents()
  const client = useQueryClient()
  return useMutation({
    mutationFn: async () => unwrap(await logoutUser(components)),
    onSettled: () => {
      client.setQueryData(SESSION_KEY, null)
      client.removeQueries({ queryKey: ACCOUNT_KEY })
    },
  })
}

export function useLeaveWhenSignedIn() {
  const { user } = useSession()
  const router = useRouter()
  useEffect(() => {
    if (user) router.history.replace(originOrHome())
  }, [user, router])
}
