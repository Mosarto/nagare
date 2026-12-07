import { type RefObject, useEffect, useRef } from 'react'
import {
  MEDIA_SEEK_SEC,
  positionState,
  seekOffset,
  sessionMetadata,
} from '../../../controllers/media-session'

interface Input {
  videoRef: RefObject<HTMLVideoElement | null>
  series: string
  episode: string | null
  image: string | null
  onPrevious: (() => void) | null
  onNext: (() => void) | null
}

const POSITION_EVERY_MS = 1000

const bind = (
  session: MediaSession,
  action: MediaSessionAction,
  handler: MediaSessionActionHandler | null,
) => {
  try {
    session.setActionHandler(action, handler)
  } catch {
    return
  }
}

export function useMediaSession({ videoRef, series, episode, image, onPrevious, onNext }: Input) {
  const steps = useRef({ onPrevious, onNext })
  steps.current = { onPrevious, onNext }
  const hasPrevious = onPrevious !== null
  const hasNext = onNext !== null

  useEffect(() => {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return
    navigator.mediaSession.metadata = new MediaMetadata(sessionMetadata({ series, episode, image }))
    return () => {
      navigator.mediaSession.metadata = null
    }
  }, [series, episode, image])

  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    const video = videoRef.current
    if (!video) return
    const session = navigator.mediaSession
    const seek = (to: number) => {
      video.currentTime = Math.min(video.duration || to, Math.max(0, to))
    }
    bind(session, 'play', () => void video.play().catch(() => undefined))
    bind(session, 'pause', () => video.pause())
    bind(session, 'seekbackward', (details) => seek(video.currentTime - seekOffset(details, MEDIA_SEEK_SEC)))
    bind(session, 'seekforward', (details) => seek(video.currentTime + seekOffset(details, MEDIA_SEEK_SEC)))
    bind(session, 'seekto', (details) => {
      if (typeof details.seekTime === 'number') seek(details.seekTime)
    })
    bind(session, 'previoustrack', hasPrevious ? () => steps.current.onPrevious?.() : null)
    bind(session, 'nexttrack', hasNext ? () => steps.current.onNext?.() : null)

    let last = 0
    const publish = (force: boolean) => {
      const now = Date.now()
      if (!force && now - last < POSITION_EVERY_MS) return
      last = now
      const state = positionState(video.duration, video.currentTime, video.playbackRate)
      if (!state) return
      try {
        session.setPositionState(state)
      } catch {
        return
      }
    }
    const onTime = () => publish(false)
    const onForce = () => publish(true)
    const onPlay = () => {
      session.playbackState = 'playing'
      publish(true)
    }
    const onPause = () => {
      session.playbackState = 'paused'
      publish(true)
    }
    video.addEventListener('timeupdate', onTime)
    video.addEventListener('ratechange', onForce)
    video.addEventListener('loadedmetadata', onForce)
    video.addEventListener('seeked', onForce)
    video.addEventListener('play', onPlay)
    video.addEventListener('pause', onPause)
    session.playbackState = video.paused ? 'paused' : 'playing'
    publish(true)
    return () => {
      video.removeEventListener('timeupdate', onTime)
      video.removeEventListener('ratechange', onForce)
      video.removeEventListener('loadedmetadata', onForce)
      video.removeEventListener('seeked', onForce)
      video.removeEventListener('play', onPlay)
      video.removeEventListener('pause', onPause)
      for (const action of [
        'play',
        'pause',
        'seekbackward',
        'seekforward',
        'seekto',
        'previoustrack',
        'nexttrack',
      ] as const)
        bind(session, action, null)
      session.playbackState = 'none'
    }
  }, [videoRef, hasPrevious, hasNext])
}
