import { useEffect, useState } from 'react'
import { clearRecentSearches, listRecentSearches, rememberSearch } from '../../../controllers/search'
import { useComponents } from '../../context'
import { RECENT_SEARCHES_CLEARED } from '../../hooks/device-data'

export function useRecentSearches() {
  const components = useComponents()
  const [recent, setRecent] = useState(() => listRecentSearches(components))
  useEffect(() => {
    const refresh = () => setRecent(listRecentSearches(components))
    window.addEventListener(RECENT_SEARCHES_CLEARED, refresh)
    return () => window.removeEventListener(RECENT_SEARCHES_CLEARED, refresh)
  }, [components])
  return {
    recent,
    remember: (query: string) => setRecent(rememberSearch(query, components)),
    clear: () => setRecent(clearRecentSearches(components)),
  }
}
