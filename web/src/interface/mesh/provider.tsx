import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { meshFrameSize } from '../../controllers/theme'
import type { MeshTheme } from '../../models/theme'
import { MeshContext, type MeshControl, type MeshState, notify } from './context'
import type { MeshWorkerMessage } from './mesh.worker'
import { noiseUrl } from './noise'

const GRAIN_PERCENT = 40
const TEXT_INTERVAL_MS = 120
const AREA_TOLERANCE = 0.15
const TEXT_LIFT = 0.5

function createControl(): MeshControl {
  return { canvases: new Set(), visible: new Set(), visibleText: new Set(), listeners: new Set() }
}

export function MeshProvider({
  theme,
  paused = false,
  children,
}: {
  theme: MeshTheme
  paused?: boolean
  children: ReactNode
}) {
  const [control] = useState(createControl)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [grain, setGrain] = useState('')

  useEffect(() => {
    let alive = true
    let frame: ImageBitmap | null = null
    let lastText = 0
    let textUrl = ''
    let staleUrl = ''
    let applied = ''
    const still = paused || matchMedia('(prefers-reduced-motion: reduce)').matches
    const root = document.documentElement
    const scratch = document.createElement('canvas')
    const running = () =>
      !still && !document.hidden && (control.visible.size > 0 || control.visibleText.size > 0)

    const paintWindows = () => {
      if (!frame) return
      for (const canvas of control.canvases) {
        const host = canvas.parentElement?.parentElement
        if (host && control.visible.has(host))
          canvas.getContext('2d')?.drawImage(frame, 0, 0, canvas.width, canvas.height)
      }
    }

    const pushText = () => {
      if (!frame || control.visibleText.size === 0) return
      const now = performance.now()
      if (now - lastText < TEXT_INTERVAL_MS) return
      lastText = now
      scratch.width = frame.width
      scratch.height = frame.height
      const draw = scratch.getContext('2d')
      if (draw) {
        draw.drawImage(frame, 0, 0)
        draw.globalCompositeOperation = 'screen'
        draw.globalAlpha = TEXT_LIFT
        draw.fillStyle = theme.accent
        draw.fillRect(0, 0, scratch.width, scratch.height)
        draw.globalCompositeOperation = 'source-over'
        draw.globalAlpha = 1
      }
      scratch.toBlob((blob) => {
        if (!blob || !alive) return
        const next = URL.createObjectURL(blob)
        const image = new Image()
        image.src = next
        image.decode().then(
          () => {
            if (!alive) return URL.revokeObjectURL(next)
            root.style.setProperty(
              '--mesh-text-image',
              textUrl ? `url(${next}), url(${textUrl})` : `url(${next})`,
            )
            if (staleUrl) URL.revokeObjectURL(staleUrl)
            staleUrl = textUrl
            textUrl = next
          },
          () => URL.revokeObjectURL(next),
        )
      })
    }

    const show = (bitmap: ImageBitmap) => {
      if (!alive) return bitmap.close()
      frame?.close()
      frame = bitmap
      paintWindows()
      pushText()
    }

    let worker: Worker | null = null
    if (typeof OffscreenCanvas !== 'undefined') {
      worker = new Worker(new URL('./mesh.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (event: MessageEvent<{ bitmap: ImageBitmap }>) => show(event.data.bitmap)
    }
    const post = (message: MeshWorkerMessage) => worker?.postMessage(message)

    const measure = () => {
      const next = meshFrameSize(innerWidth, innerHeight)
      if (applied) {
        const [pw, ph] = applied.split('x').map(Number) as [number, number]
        if (Math.abs(next.w * next.h - pw * ph) < AREA_TOLERANCE * next.w * next.h) return
      }
      applied = `${next.w}x${next.h}`
      setSize(next)
      post({ type: 'config', w: next.w, h: next.h, spots: theme.spots, still: !running() })
    }

    const changed = () => {
      paintWindows()
      post({ type: running() ? 'resume' : 'pause' })
    }

    control.listeners.add(changed)
    setGrain(noiseUrl())
    measure()
    document.addEventListener('visibilitychange', changed)
    addEventListener('resize', measure)
    return () => {
      alive = false
      control.listeners.delete(changed)
      worker?.terminate()
      frame?.close()
      document.removeEventListener('visibilitychange', changed)
      removeEventListener('resize', measure)
      if (textUrl) URL.revokeObjectURL(textUrl)
      if (staleUrl) URL.revokeObjectURL(staleUrl)
      root.style.removeProperty('--mesh-text-image')
      notify(control)
    }
  }, [theme.spots, theme.accent, paused, control])

  const value = useMemo<MeshState>(
    () => ({ size, grain, grainAlpha: (GRAIN_PERCENT / 100) * 0.5, control }),
    [size, grain, control],
  )
  return <MeshContext.Provider value={value}>{children}</MeshContext.Provider>
}
