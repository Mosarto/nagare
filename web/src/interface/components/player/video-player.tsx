import { Link } from '@tanstack/react-router'
import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {
  bufferedEnd,
  canSkipIntro,
  countdownFraction,
  countdownLeft,
  countdownRunning,
  DOUBLE_TAP_MS,
  formatTime,
  IDLE_HIDE_MS,
  introTarget,
  keyAction,
  keyAllowed,
  NOTE_MS,
  type PlayerAction,
  RESUME_TOAST_MS,
  ratioOf,
  SEEK_STEP_SEC,
  SHORTCUTS,
  SLIDER_STEP_SEC,
  SPEEDS,
  seekBy,
  seekToTenth,
  speedLabel,
  upNextVisible,
  volumeBy,
} from '../../../controllers/player-rules'
import type { PlayerRef } from '../../../models/content'
import { useSingleKeyShortcuts } from '../../hooks/shortcut-prefs'
import { MeshLayer } from '../../mesh/layer'
import { ArtImage } from '../media/art-image'
import { ControlMenu, type MenuItem } from './control-menu'
import { PlayerIcon, type PlayerIconName } from './icons'
import { Slider } from './slider'
import { useMediaSession } from './use-media-session'
import { usePlayerPrefs } from './use-player-prefs'
import './player.css'

export interface NextEpisodeInfo {
  label: string
  thumb: string | null
}

export interface VideoHandlers {
  onLoadedMetadata: (video: HTMLVideoElement) => void
  onTimeUpdate: (video: HTMLVideoElement) => void
  onPause: () => void
  onPlay: () => void
  onEnded: () => void
  onError: (video: HTMLVideoElement) => void
}

interface VideoPlayerProps {
  frameRef: RefObject<HTMLElement | null>
  videoRef: RefObject<HTMLVideoElement | null>
  src: string
  title: string
  subtitle: string | null
  isMovie: boolean
  players: PlayerRef[]
  playerIndex: number
  onChoosePlayer: (name: string) => void
  onPrevious: (() => void) | null
  onNext: (() => void) | null
  onAutoNext: (() => void) | null
  nextEpisode: NextEpisodeInfo | null
  handlers: VideoHandlers
  artwork?: string | null
  backTo?: string | null
  resumedAt?: number | null
  children?: ReactNode
}

interface Flash {
  id: number
  icon: PlayerIconName
  text: string
}

type MenuId = 'speed' | 'settings'
type SettingsView = 'root' | 'speed' | 'source' | 'shortcuts'

const BLOCKING =
  '.pl-menu, [role="menu"], [role="listbox"], [role="dialog"], [role="tablist"], [role="combobox"]'

const TYPING_TAGS = ['INPUT', 'TEXTAREA', 'SELECT']

const isTyping = (target: EventTarget | null): boolean => {
  const element = target as HTMLElement | null
  if (!element?.tagName) return false
  return element.isContentEditable || TYPING_TAGS.includes(element.tagName)
}

export function VideoPlayer({
  frameRef,
  videoRef,
  src,
  title,
  subtitle,
  isMovie,
  players,
  playerIndex,
  onChoosePlayer,
  onPrevious,
  onNext,
  onAutoNext,
  nextEpisode,
  handlers,
  artwork = null,
  backTo = null,
  resumedAt = null,
  children,
}: VideoPlayerProps) {
  const [prefs, setPrefs] = usePlayerPrefs()
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const { enabled: shortcutsOn } = useSingleKeyShortcuts()
  const shortcutsRef = useRef(shortcutsOn)
  shortcutsRef.current = shortcutsOn
  const rootRef = useRef<HTMLDivElement>(null)
  const replayRef = useRef<HTMLButtonElement>(null)
  const [paused, setPaused] = useState(true)
  const [ended, setEnded] = useState(false)
  const [waiting, setWaiting] = useState(true)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [awake, setAwake] = useState(true)
  const [menu, setMenu] = useState<MenuId | null>(null)
  const [settingsView, setSettingsView] = useState<SettingsView>('root')
  const [flash, setFlash] = useState<Flash | null>(null)
  const [announce, setAnnounce] = useState({ text: '', n: 0 })
  const [skipped, setSkipped] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [pip, setPip] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [resume, setResume] = useState<number | null>(null)
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const idleTimer = useRef(0)
  const flashTimer = useRef(0)
  const noteTimer = useRef(0)
  const resumeTimer = useRef(0)
  const clickTimer = useRef(0)
  const overControls = useRef(false)
  const pointerKind = useRef('mouse')
  const lastTap = useRef({ at: 0, side: 0 })
  const fired = useRef(false)
  const live = useRef({ paused, menu, duration })
  live.current = { paused, menu, duration }
  const pipSupported = document.pictureInPictureEnabled === true

  const say = useCallback((text: string) => setAnnounce((previous) => ({ text, n: previous.n + 1 })), [])
  const show = useCallback((icon: PlayerIconName, text: string) => {
    window.clearTimeout(flashTimer.current)
    setFlash((previous) => ({ id: (previous?.id ?? 0) + 1, icon, text }))
    flashTimer.current = window.setTimeout(() => setFlash(null), 800)
  }, [])

  const notify = useCallback((text: string) => {
    window.clearTimeout(noteTimer.current)
    setNote(text)
    setAnnounce((previous) => ({ text, n: previous.n + 1 }))
    noteTimer.current = window.setTimeout(() => setNote(null), NOTE_MS)
  }, [])

  useEffect(() => {
    if (resumedAt === null) return
    setResume(resumedAt)
    window.clearTimeout(resumeTimer.current)
    resumeTimer.current = window.setTimeout(() => setResume(null), RESUME_TOAST_MS)
  }, [resumedAt])

  const nextOn = upNextVisible({ position: time, duration, ended, hasNext: nextEpisode !== null, dismissed })
  const endCard = ended && !nextOn
  const intro = canSkipIntro({ position: time, duration, isMovie, skipped })
  const visible = awake || paused || ended || menu !== null || nextOn
  const counting = countdownRunning({ nextOn, autoplay: prefs.autoplayNext, ended, leaving })

  useEffect(() => {
    if (endCard) replayRef.current?.focus({ preventScroll: true })
  }, [endCard])

  const wake = useCallback(() => {
    setAwake(true)
    window.clearTimeout(idleTimer.current)
    idleTimer.current = window.setTimeout(() => {
      const busy =
        overControls.current ||
        live.current.menu !== null ||
        live.current.paused ||
        rootRef.current?.querySelector('.pl-controls :focus-visible')
      if (!busy) setAwake(false)
    }, IDLE_HIDE_MS)
  }, [])

  // biome-ignore lint/correctness/useExhaustiveDependencies: restart the idle timer when playback or menus change
  useEffect(() => {
    wake()
    return () => window.clearTimeout(idleTimer.current)
  }, [paused, menu, wake])

  useEffect(
    () => () => {
      window.clearTimeout(flashTimer.current)
      window.clearTimeout(clickTimer.current)
      window.clearTimeout(noteTimer.current)
      window.clearTimeout(resumeTimer.current)
    },
    [],
  )

  useEffect(() => {
    const element = videoRef.current
    if (!element) return
    element.volume = prefs.volume
    element.muted = prefs.muted
    element.defaultPlaybackRate = prefs.speed
    element.playbackRate = prefs.speed
  }, [prefs.volume, prefs.muted, prefs.speed, videoRef])

  useEffect(() => {
    let was = false
    const onChange = () => {
      const now = document.fullscreenElement === frameRef.current
      setFullscreen(now)
      if (was && !now) rootRef.current?.focus({ preventScroll: true })
      was = now
    }
    document.addEventListener('fullscreenchange', onChange)
    onChange()
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [frameRef])

  useMediaSession({
    videoRef,
    series: title,
    episode: subtitle,
    image: artwork,
    onPrevious,
    onNext,
  })

  useEffect(() => {
    const element = videoRef.current
    if (!element) return
    const enter = () => setPip(true)
    const leave = () => setPip(false)
    element.addEventListener('enterpictureinpicture', enter)
    element.addEventListener('leavepictureinpicture', leave)
    return () => {
      element.removeEventListener('enterpictureinpicture', enter)
      element.removeEventListener('leavepictureinpicture', leave)
    }
  }, [videoRef])

  const toggle = useCallback(() => {
    const element = videoRef.current
    if (!element) return
    if (element.paused || element.ended) {
      if (element.ended) element.currentTime = 0
      void element.play().catch(() => undefined)
      show('play', 'Reproduzir')
    } else {
      element.pause()
      show('pause', 'Pausa')
    }
  }, [videoRef, show])

  const seekTo = useCallback(
    (seconds: number) => {
      const element = videoRef.current
      if (!element) return
      element.currentTime = seconds
      setTime(seconds)
    },
    [videoRef],
  )

  const jump = useCallback(
    (delta: number) => {
      const element = videoRef.current
      if (!element) return
      seekTo(seekBy(element.currentTime, delta, live.current.duration))
      show(delta < 0 ? 'back10' : 'forward10', `${delta < 0 ? '-' : '+'}${Math.abs(delta)} s`)
      say(delta < 0 ? `Voltou ${Math.abs(delta)} segundos` : `Avançou ${delta} segundos`)
    },
    [videoRef, seekTo, show, say],
  )

  const changeVolume = useCallback(
    (volume: number) => {
      setPrefs({ volume, muted: false })
      show(
        volume === 0 ? 'volumeMute' : volume < 0.5 ? 'volumeLow' : 'volumeHigh',
        `${Math.round(volume * 100)}%`,
      )
    },
    [setPrefs, show],
  )

  const toggleMute = useCallback(() => {
    const { volume, muted } = prefsRef.current
    const silent = muted || volume === 0
    setPrefs({ muted: !silent, volume: silent && volume === 0 ? 0.5 : volume })
    show(silent ? 'volumeHigh' : 'volumeMute', silent ? 'Som ligado' : 'Mudo')
  }, [setPrefs, show])

  const toggleFullscreen = useCallback(() => {
    const frame = frameRef.current
    const element = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
    const unavailable = () => notify('A tela cheia não está disponível aqui')
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    else if (frame && document.fullscreenEnabled) {
      let told = false
      const refused = () => {
        if (told || document.fullscreenElement) return
        told = true
        unavailable()
      }
      void frame.requestFullscreen().catch(refused)
      window.setTimeout(refused, 1500)
    } else if (element?.webkitEnterFullscreen) element.webkitEnterFullscreen()
    else unavailable()
  }, [frameRef, videoRef, notify])

  const togglePip = useCallback(() => {
    const element = videoRef.current
    if (!element) return
    if (document.pictureInPictureElement) void document.exitPictureInPicture().catch(() => undefined)
    else void element.requestPictureInPicture().catch(() => notify('Imagem em imagem indisponível'))
  }, [videoRef, notify])

  const toggleTheatre = useCallback(() => {
    const next = !prefsRef.current.theatre
    setPrefs({ theatre: next })
    say(next ? 'Modo teatro ligado' : 'Modo teatro desligado')
  }, [setPrefs, say])

  const skipIntro = useCallback(() => {
    const element = videoRef.current
    if (!element) return
    seekTo(introTarget(element.currentTime, live.current.duration))
    setSkipped(true)
    show('skip', 'Abertura pulada')
    say('Abertura pulada')
  }, [videoRef, seekTo, show, say])

  const fromStart = useCallback(() => {
    window.clearTimeout(resumeTimer.current)
    setResume(null)
    seekTo(0)
    say('Do início')
  }, [seekTo, say])

  const goNow = useCallback(() => {
    if (fired.current) return
    fired.current = true
    setLeaving(true)
    onAutoNext?.()
  }, [onAutoNext])

  const run = useCallback(
    (action: PlayerAction) => {
      switch (action.type) {
        case 'toggle':
          toggle()
          return true
        case 'seek':
          jump(action.delta)
          return true
        case 'seekTenth':
          if (live.current.duration > 0) seekTo(seekToTenth(action.digit, live.current.duration))
          return true
        case 'volume':
          changeVolume(volumeBy(prefsRef.current.muted ? 0 : prefsRef.current.volume, action.direction))
          return true
        case 'mute':
          toggleMute()
          return true
        case 'fullscreen':
          toggleFullscreen()
          return true
        case 'theatre':
          toggleTheatre()
          return true
        case 'next':
          onNext?.()
          return onNext !== null
        case 'skipIntro':
          return false
        case 'escape':
          if (live.current.menu !== null) {
            setMenu(null)
            return true
          }
          if (prefsRef.current.theatre && !document.fullscreenElement) {
            setPrefs({ theatre: false })
            return true
          }
          return false
      }
    },
    [toggle, jump, seekTo, changeVolume, toggleMute, toggleFullscreen, toggleTheatre, onNext, setPrefs],
  )

  const skipNow = useRef({ intro, skipIntro, notify })
  skipNow.current = { intro, skipIntro, notify }

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTyping(event.target)) return
      const target = event.target as HTMLElement
      if (target.closest?.(BLOCKING) || document.querySelector('dialog[open]')) return
      const onButton = target.closest?.('button, a') !== null
      if ((event.key === ' ' || event.key === 'Enter') && onButton) return
      const action = keyAction({
        key: event.key,
        ctrl: event.ctrlKey,
        alt: event.altKey,
        meta: event.metaKey,
      })
      if (!action) return
      const context = {
        enabled: shortcutsRef.current,
        focusIn: root.contains(document.activeElement),
        pointerIn: root.matches(':hover'),
      }
      if (!keyAllowed(event.key, action, context)) return
      if (action.type === 'skipIntro') {
        event.preventDefault()
        if (skipNow.current.intro) skipNow.current.skipIntro()
        else skipNow.current.notify('Sem abertura para pular')
      } else if (run(action)) event.preventDefault()
      wake()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [run, wake])

  useEffect(() => {
    if (!counting) return
    const started = Date.now() - elapsed
    const timer = window.setInterval(() => setElapsed(Date.now() - started), 250)
    return () => window.clearInterval(timer)
  }, [counting, elapsed])

  useEffect(() => {
    if (!nextOn) setElapsed(0)
  }, [nextOn])

  useEffect(() => {
    if (counting && countdownLeft(elapsed) === 0) goNow()
  }, [counting, elapsed, goNow])

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const observer = new ResizeObserver(() => root.style.setProperty('--pl-h', `${root.clientHeight}px`))
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  const syncBuffered = (element: HTMLVideoElement) => {
    const ranges: Array<[number, number]> = []
    for (let index = 0; index < element.buffered.length; index += 1)
      ranges.push([element.buffered.start(index), element.buffered.end(index)])
    setBuffered(
      element.duration > 0 ? ratioOf(bufferedEnd(ranges, element.currentTime), element.duration) : 0,
    )
  }

  const surfaceClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    rootRef.current?.focus({ preventScroll: true })
    if (pointerKind.current === 'touch') {
      const rect = event.currentTarget.getBoundingClientRect()
      const x = (event.clientX - rect.left) / rect.width
      const side = x < 0.35 ? -1 : x > 0.65 ? 1 : 0
      const now = Date.now()
      if (side !== 0 && side === lastTap.current.side && now - lastTap.current.at < DOUBLE_TAP_MS) {
        lastTap.current = { at: 0, side: 0 }
        jump(side * SEEK_STEP_SEC)
      } else lastTap.current = { at: now, side }
      wake()
      return
    }
    window.clearTimeout(clickTimer.current)
    clickTimer.current = window.setTimeout(toggle, 220)
  }

  const surfaceDouble = () => {
    if (pointerKind.current === 'touch') return
    window.clearTimeout(clickTimer.current)
    toggleFullscreen()
  }

  const chooseSpeed = (speed: number, back: boolean): MenuItem => ({
    id: `speed-${speed}`,
    label: speedLabel(speed),
    role: 'menuitemradio',
    checked: prefs.speed === speed,
    keepOpen: back,
    onSelect: () => {
      setPrefs({ speed })
      say(`Velocidade ${speedLabel(speed)}`)
      if (back) setSettingsView('root')
    },
  })

  const settingsItems = (): MenuItem[] => {
    if (settingsView === 'speed') return SPEEDS.map((speed) => chooseSpeed(speed, true))
    if (settingsView === 'source')
      return players.map((option, index) => ({
        id: option.id,
        label: option.name,
        role: 'menuitemradio',
        checked: index === playerIndex,
        onSelect: () => onChoosePlayer(option.name),
      }))
    const items: MenuItem[] = [
      {
        id: 'autoplay',
        label: 'Reprodução automática',
        role: 'menuitemcheckbox',
        checked: prefs.autoplayNext,
        keepOpen: true,
        onSelect: () => {
          setPrefs({ autoplayNext: !prefs.autoplayNext })
          say(prefs.autoplayNext ? 'Reprodução automática desligada' : 'Reprodução automática ligada')
        },
      },
      {
        id: 'speed',
        label: 'Velocidade',
        role: 'menuitem',
        hint: speedLabel(prefs.speed),
        submenu: true,
        keepOpen: true,
        onSelect: () => setSettingsView('speed'),
      },
    ]
    if (players.length > 1)
      items.push({
        id: 'source',
        label: 'Player',
        role: 'menuitem',
        hint: players[playerIndex]?.name,
        submenu: true,
        keepOpen: true,
        onSelect: () => setSettingsView('source'),
      })
    items.push({
      id: 'shortcuts',
      label: 'Atalhos',
      role: 'menuitem',
      submenu: true,
      keepOpen: true,
      onSelect: () => setSettingsView('shortcuts'),
    })
    return items
  }

  const settingsTitle = {
    root: 'Configurações',
    speed: 'Velocidade',
    source: 'Player',
    shortcuts: 'Atalhos',
  }[settingsView]

  const muted = prefs.muted || prefs.volume === 0
  const volumeIcon: PlayerIconName = muted ? 'volumeMute' : prefs.volume < 0.5 ? 'volumeLow' : 'volumeHigh'
  const left = countdownLeft(elapsed)
  const ring = 2 * Math.PI * 18
  const showBig = (paused || ended) && !waiting && !endCard
  const showSpinner = waiting && !paused && !ended

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label="Player de vídeo"
      tabIndex={-1}
      className={`pl-root${visible ? '' : ' is-ui-hidden is-idle'}${intro && !nextOn ? ' has-skip' : ''}`}
      onPointerMove={(event) => {
        pointerKind.current = event.pointerType
        wake()
      }}
      onPointerDown={(event) => {
        pointerKind.current = event.pointerType
        wake()
      }}
      onFocus={wake}
    >
      {/* biome-ignore lint/a11y/useMediaCaption: the source provides no caption tracks */}
      <video
        ref={videoRef}
        src={src}
        playsInline
        preload="metadata"
        className="pl-video"
        onLoadedMetadata={(event) => {
          const element = event.currentTarget
          setDuration(Number.isFinite(element.duration) ? element.duration : 0)
          element.volume = prefsRef.current.volume
          element.muted = prefsRef.current.muted
          element.playbackRate = prefsRef.current.speed
          handlers.onLoadedMetadata(element)
          setTime(element.currentTime)
        }}
        onDurationChange={(event) =>
          setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)
        }
        onTimeUpdate={(event) => {
          setTime(event.currentTarget.currentTime)
          syncBuffered(event.currentTarget)
          handlers.onTimeUpdate(event.currentTarget)
        }}
        onProgress={(event) => syncBuffered(event.currentTarget)}
        onPlay={() => {
          setPaused(false)
          setEnded(false)
          handlers.onPlay()
        }}
        onPlaying={() => setWaiting(false)}
        onPause={() => {
          setPaused(true)
          handlers.onPause()
        }}
        onWaiting={() => setWaiting(true)}
        onSeeking={() => setWaiting(true)}
        onSeeked={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onEnded={() => {
          setEnded(true)
          setPaused(true)
          handlers.onEnded()
        }}
        onError={(event) => handlers.onError(event.currentTarget)}
        onVolumeChange={(event) => {
          const element = event.currentTarget
          const current = prefsRef.current
          if (Math.abs(element.volume - current.volume) > 0.001 || element.muted !== current.muted)
            setPrefs({ volume: element.volume, muted: element.muted })
        }}
        onRateChange={(event) => {
          const rate = event.currentTarget.playbackRate
          if (SPEEDS.includes(rate) && rate !== prefsRef.current.speed) setPrefs({ speed: rate })
        }}
      />
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: every surface action has a button and a key */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: pointer surface over the video */}
      <div className="pl-surface" onClick={surfaceClick} onDoubleClick={surfaceDouble} />
      <div className="pl-scrim" aria-hidden="true" />
      <div className="pl-top" aria-hidden="true">
        <p className="pl-top-title">{title}</p>
        {subtitle && <p className="pl-top-sub">{subtitle}</p>}
      </div>

      {showSpinner && (
        <div className="pl-spinner" role="status" aria-label="Carregando vídeo">
          <span />
        </div>
      )}

      {flash && (
        <div className="pl-flash" key={flash.id} aria-hidden="true">
          <PlayerIcon name={flash.icon} />
          <span>{flash.text}</span>
        </div>
      )}

      {showBig && (
        <button
          type="button"
          className="pl-big mesh-host"
          aria-label={ended ? 'Assistir de novo' : 'Reproduzir'}
          onClick={toggle}
        >
          <MeshLayer />
          <PlayerIcon name={ended ? 'replay' : 'play'} />
        </button>
      )}

      {note && (
        <p className="pl-note" aria-hidden="true">
          {note}
        </p>
      )}

      {resume !== null && (
        <div className="pl-resume">
          <span>Retomando de {formatTime(resume)}</span>
          <button type="button" onClick={fromStart}>
            Do início
          </button>
        </div>
      )}

      {intro && !nextOn && (
        <button type="button" className="pl-skip mesh-host" onClick={skipIntro}>
          <MeshLayer radius="0.75rem" />
          <PlayerIcon name="skip" />
          Pular abertura
        </button>
      )}

      {nextOn && nextEpisode && (
        <section className="pl-next" aria-label="Próximo episódio">
          <div className="pl-next-thumb">
            <ArtImage src={nextEpisode.thumb} width={320} height={180} />
          </div>
          <div className="pl-next-body">
            <p className="pl-next-kicker">
              {leaving ? 'Abrindo…' : counting ? `Próximo episódio em ${left} s` : 'A seguir'}
            </p>
            <p className="pl-next-name">{nextEpisode.label}</p>
            <div className="pl-next-actions">
              <button type="button" className="btn btn-mesh btn-sm mesh-host" onClick={goNow}>
                <MeshLayer radius="0.75rem" />
                Assistir agora
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDismissed(true)}>
                Cancelar
              </button>
            </div>
          </div>
          {counting && !reduced && (
            <svg className="pl-ring" viewBox="0 0 40 40" aria-hidden="true">
              <circle cx="20" cy="20" r="18" className="pl-ring-bg" />
              <circle
                cx="20"
                cy="20"
                r="18"
                className="pl-ring-fg"
                strokeDasharray={ring}
                strokeDashoffset={ring * (1 - countdownFraction(elapsed))}
              />
            </svg>
          )}
        </section>
      )}

      {endCard && (
        <section className="pl-end" aria-label={isMovie ? 'Fim do filme' : 'Fim do episódio'}>
          <h2 className="pl-end-title">{isMovie ? 'Fim do filme' : 'Fim do episódio'}</h2>
          <div className="pl-next-actions">
            <button ref={replayRef} type="button" className="btn btn-mesh btn-sm mesh-host" onClick={toggle}>
              <MeshLayer radius="0.75rem" />
              <PlayerIcon name="replay" />
              Assistir de novo
            </button>
            {nextEpisode && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={goNow}>
                Próximo episódio
              </button>
            )}
            {backTo && (
              <Link to="/titulo/$id" params={{ id: backTo }} className="btn btn-ghost btn-sm">
                {isMovie ? 'Detalhes do filme' : 'Voltar para a série'}
              </Link>
            )}
          </div>
        </section>
      )}

      {children}
      <div
        className="pl-controls"
        onPointerEnter={() => {
          overControls.current = true
        }}
        onPointerLeave={() => {
          overControls.current = false
          wake()
        }}
      >
        <Slider
          label="Barra de progresso"
          value={time}
          max={duration}
          step={SLIDER_STEP_SEC}
          valueText={`${formatTime(time)} de ${formatTime(duration)}`}
          buffered={buffered}
          tooltip={(ratio) => formatTime(ratio * duration)}
          onInput={(value) => seekTo(value)}
        />
        <div className="pl-row">
          <button
            type="button"
            className="pl-btn"
            aria-label={paused ? 'Reproduzir' : 'Pausar'}
            data-tip={paused ? 'Reproduzir (k)' : 'Pausar (k)'}
            onClick={toggle}
          >
            <PlayerIcon name={paused ? 'play' : 'pause'} />
          </button>
          <button
            type="button"
            className="pl-btn pl-hide-sm"
            aria-label="Episódio anterior"
            data-tip="Episódio anterior"
            disabled={!onPrevious}
            onClick={() => onPrevious?.()}
          >
            <PlayerIcon name="previous" />
          </button>
          <button
            type="button"
            className="pl-btn"
            aria-label="Voltar 10 segundos"
            data-tip="Voltar 10 s (j)"
            onClick={() => jump(-SEEK_STEP_SEC)}
          >
            <PlayerIcon name="back10" />
          </button>
          <button
            type="button"
            className="pl-btn"
            aria-label="Avançar 10 segundos"
            data-tip="Avançar 10 s (l)"
            onClick={() => jump(SEEK_STEP_SEC)}
          >
            <PlayerIcon name="forward10" />
          </button>
          <button
            type="button"
            className="pl-btn pl-hide-sm"
            aria-label="Próximo episódio"
            data-tip="Próximo episódio (n)"
            disabled={!onNext}
            onClick={() => onNext?.()}
          >
            <PlayerIcon name="next" />
          </button>
          <div className="pl-volume pl-hide-sm">
            <button
              type="button"
              className="pl-btn"
              aria-label={muted ? 'Ativar o som' : 'Silenciar'}
              data-tip={muted ? 'Ativar o som (m)' : 'Silenciar (m)'}
              onClick={toggleMute}
            >
              <PlayerIcon name={volumeIcon} />
            </button>
            <Slider
              label="Volume"
              className="pl-vol-slider"
              value={Math.round((muted ? 0 : prefs.volume) * 100)}
              max={100}
              step={5}
              valueText={`${Math.round((muted ? 0 : prefs.volume) * 100)}%`}
              onInput={(value) => setPrefs({ volume: Math.round(value) / 100, muted: false })}
            />
          </div>
          <p className="pl-time" aria-hidden="true">
            {formatTime(time)}
            <span className="pl-time-total"> / {formatTime(duration)}</span>
          </p>
          <span className="pl-grow" />
          <div className="pl-hide-sm">
            <ControlMenu
              id="pl-speed"
              open={menu === 'speed'}
              onOpenChange={(open) => setMenu(open ? 'speed' : null)}
              label="Velocidade de reprodução"
              trigger={<span className="pl-speed">{prefs.speed.toLocaleString('pt-BR')}x</span>}
              title="Velocidade"
              items={SPEEDS.map((speed) => chooseSpeed(speed, false))}
            />
          </div>
          <ControlMenu
            id="pl-settings"
            open={menu === 'settings'}
            onOpenChange={(open) => {
              setMenu(open ? 'settings' : null)
              setSettingsView('root')
            }}
            label="Configurações"
            trigger={<PlayerIcon name="settings" />}
            title={settingsTitle}
            items={settingsView === 'shortcuts' ? undefined : settingsItems()}
            onBack={settingsView === 'root' ? undefined : () => setSettingsView('root')}
            content={
              settingsView === 'shortcuts' ? (
                <dl className="pl-keys">
                  {SHORTCUTS.map((shortcut) => (
                    <div key={shortcut.keys}>
                      <dt>{shortcut.keys}</dt>
                      <dd>{shortcut.label}</dd>
                    </div>
                  ))}
                </dl>
              ) : undefined
            }
          />
          {pipSupported && (
            <button
              type="button"
              className="pl-btn pl-hide-sm"
              aria-label="Imagem em imagem"
              aria-pressed={pip}
              data-tip="Imagem em imagem"
              onClick={togglePip}
            >
              <PlayerIcon name="pip" />
            </button>
          )}
          <button
            type="button"
            className="pl-btn pl-hide-sm"
            aria-label="Modo teatro"
            aria-pressed={prefs.theatre}
            data-tip="Modo teatro (t)"
            onClick={toggleTheatre}
          >
            <PlayerIcon name={prefs.theatre ? 'theatreExit' : 'theatre'} />
          </button>
          <button
            type="button"
            className="pl-btn"
            aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            data-tip={fullscreen ? 'Sair da tela cheia (f)' : 'Tela cheia (f)'}
            onClick={toggleFullscreen}
          >
            <PlayerIcon name={fullscreen ? 'fullscreenExit' : 'fullscreen'} />
          </button>
        </div>
      </div>
      <div className="pl-sr" aria-live="polite" role="status">
        {announce.text}
        {announce.n % 2 ? ' ' : ''}
      </div>
    </div>
  )
}
