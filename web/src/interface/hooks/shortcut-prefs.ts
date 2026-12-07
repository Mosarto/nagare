import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getShortcutsEnabled, setShortcutsEnabled } from '../../controllers/shortcut-prefs'
import { useComponents } from '../context'

const KEY = ['shortcutsEnabled'] as const

export function useSingleKeyShortcuts(): { enabled: boolean; setEnabled: (value: boolean) => void } {
  const components = useComponents()
  const client = useQueryClient()
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: () => getShortcutsEnabled(components),
    initialData: () => getShortcutsEnabled(components),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  })
  return {
    enabled: data,
    setEnabled: (value) => client.setQueryData(KEY, setShortcutsEnabled(value, components)),
  }
}
