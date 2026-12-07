import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { startComponents } from './components'
import { App } from './interface/app'
import { bootTheme } from './interface/theme'
import './interface/styles/app.css'

const components = startComponents()
const theme = bootTheme(components)

const container = document.getElementById('root')
if (!container) throw new Error('root element is missing')
createRoot(container).render(
  <StrictMode>
    <App components={components} theme={theme} />
  </StrictMode>,
)

const RELOAD_KEY = 'nagare:preload-reload'
const RELOAD_GAP_MS = 30_000

window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
  if (Date.now() - last < RELOAD_GAP_MS) return
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  event.preventDefault()
  window.location.reload()
})

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js'))
}
