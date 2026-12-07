import { defaultShouldDehydrateQuery } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { RouterProvider } from '@tanstack/react-router'
import { useCallback, useEffect } from 'react'
import type { Components } from '../components'
import { createQueryPersister } from '../gateways/storage/query-cache'
import type { MeshTheme } from '../models/theme'
import { ShortcutsSheet } from './components/ui/shortcuts-sheet'
import { ToastProvider } from './components/ui/toast'
import { ComponentsProvider } from './context'
import { createQueryClient } from './query-client'
import { RouteEffects } from './route-effects'
import { router } from './router'
import { ThemeProvider } from './theme'

const CACHE_VERSION = '3'
const DAY_MS = 24 * 60 * 60 * 1000
const queryClient = createQueryClient()
const CALM = '(prefers-reduced-motion: reduce)'
const ignore = () => undefined

function guardViewTransitions() {
  if (typeof document.startViewTransition !== 'function') return
  const start = document.startViewTransition.bind(document)
  document.startViewTransition = (...args: Parameters<typeof start>) => {
    const transition = start(...args)
    transition.ready.catch(ignore)
    transition.updateCallbackDone.catch(ignore)
    transition.finished.catch(ignore)
    return transition
  }
}

guardViewTransitions()

function useViewTransitions() {
  useEffect(() => {
    const calm = window.matchMedia(CALM)
    const apply = () =>
      router.update({
        defaultViewTransition:
          typeof document.startViewTransition === 'function' && !calm.matches
            ? {
                types: ({ pathChanged }) =>
                  pathChanged && document.visibilityState === 'visible' ? ['page'] : false,
              }
            : false,
      })
    apply()
    calm.addEventListener('change', apply)
    return () => calm.removeEventListener('change', apply)
  }, [])
}

const persister = createQueryPersister()

export function App({ components, theme }: { components: Components; theme: MeshTheme }) {
  useViewTransitions()
  const go = useCallback((to: string) => void router.navigate({ to }), [])
  return (
    <ComponentsProvider components={components}>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: DAY_MS,
          buster: CACHE_VERSION,
          dehydrateOptions: {
            shouldDehydrateQuery: (query) =>
              defaultShouldDehydrateQuery(query) && query.queryKey[0] === 'content',
          },
        }}
      >
        <ThemeProvider initial={theme}>
          <ToastProvider>
            <RouterProvider router={router} />
            <RouteEffects />
            <ShortcutsSheet onGo={go} />
          </ToastProvider>
        </ThemeProvider>
      </PersistQueryClientProvider>
    </ComponentsProvider>
  )
}
