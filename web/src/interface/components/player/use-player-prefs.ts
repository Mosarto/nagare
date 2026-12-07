import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getPlayerPrefs, updatePlayerPrefs } from '../../../controllers/player-prefs'
import type { PlayerPrefs } from '../../../models/player-prefs'
import { useComponents } from '../../context'

const KEY = ['playerPrefs'] as const

export function usePlayerPrefs(): [PlayerPrefs, (patch: Partial<PlayerPrefs>) => void] {
  const components = useComponents()
  const client = useQueryClient()
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: () => getPlayerPrefs(components),
    initialData: () => getPlayerPrefs(components),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  })
  const change = (patch: Partial<PlayerPrefs>) =>
    client.setQueryData(KEY, updatePlayerPrefs(patch, components))
  return [data, change]
}
