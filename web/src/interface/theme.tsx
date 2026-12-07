import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import type { Components } from '../components'
import {
  getMeshPaused,
  getMeshTheme,
  resetPrimaryColor,
  setMeshPaused,
  setPrimaryColor,
} from '../controllers/theme'
import type { Either } from '../models/either'
import type { Failure } from '../models/failure'
import type { MeshTheme } from '../models/theme'
import { useComponents } from './context'
import { MeshProvider } from './mesh/provider'

export function applyThemeVariables(theme: MeshTheme): void {
  const style = document.documentElement.style
  style.setProperty('--mesh-brand', theme.primary)
  style.setProperty('--mesh-glow', theme.glow)
  style.setProperty('--mesh-fallback', theme.fallback)
  style.setProperty('--mesh-ink', theme.ink)
  style.setProperty('--mesh-ring', theme.ring)
  style.setProperty('--accent', theme.accent)
  style.setProperty('--accent-ring', theme.ring)
  style.setProperty('--accent-soft', theme.accentSoft)
  style.setProperty('--accent-line', theme.accentLine)
  style.setProperty('--accent-ink', theme.accentInk)
}

export const bootTheme = (components: Pick<Components, 'storage'>): MeshTheme => {
  const theme = getMeshTheme(components)
  applyThemeVariables(theme)
  return theme
}

interface ThemeValue {
  theme: MeshTheme
  setPrimary: (hex: string) => Either<MeshTheme, Failure>
  resetPrimary: () => void
  paused: boolean
  setPaused: (paused: boolean) => void
}

const ThemeContext = createContext<ThemeValue | null>(null)

export function ThemeProvider({ initial, children }: { initial: MeshTheme; children: ReactNode }) {
  const components = useComponents()
  const [theme, setTheme] = useState(initial)
  const setPrimary = useCallback(
    (hex: string) => {
      const result = setPrimaryColor(hex, components)
      if (result.ok) {
        applyThemeVariables(result.value)
        setTheme(result.value)
      }
      return result
    },
    [components],
  )
  const resetPrimary = useCallback(() => {
    const next = resetPrimaryColor(components)
    applyThemeVariables(next)
    setTheme(next)
  }, [components])
  const [paused, setPausedState] = useState(() => getMeshPaused(components))
  const setPaused = useCallback(
    (next: boolean) => {
      setMeshPaused(next, components)
      setPausedState(next)
    },
    [components],
  )
  const value = useMemo(
    () => ({ theme, setPrimary, resetPrimary, paused, setPaused }),
    [theme, setPrimary, resetPrimary, paused, setPaused],
  )
  return (
    <ThemeContext.Provider value={value}>
      <MeshProvider theme={theme} paused={paused}>
        {children}
      </MeshProvider>
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('ThemeProvider is missing')
  return value
}
