import { createContext, type ReactNode, useContext } from 'react'
import type { Components } from '../components'

const ComponentsContext = createContext<Components | null>(null)

export function ComponentsProvider({
  components,
  children,
}: {
  components: Components
  children: ReactNode
}) {
  return <ComponentsContext.Provider value={components}>{children}</ComponentsContext.Provider>
}

export function useComponents(): Components {
  const components = useContext(ComponentsContext)
  if (!components) throw new Error('ComponentsProvider is missing')
  return components
}
