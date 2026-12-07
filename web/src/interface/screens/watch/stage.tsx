import { Link } from '@tanstack/react-router'
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { completesEpisode, RESUME_MIN_SEC } from '../../../controllers/player-rules'
import type { Episode, PlayerRef } from '../../../models/content'
import type { MediaRef } from '../../../models/tracking'
import { usePlayerPrefs } from '../../components/player/use-player-prefs'
import { VideoPlayer } from '../../components/player/video-player'
import { EmptyState } from '../../components/states/empty-state'
import { ProblemState } from '../../components/states/problem-state'
import { Button } from '../../components/ui/button'
import { Icon } from '../../components/ui/icon'
import { Skeleton } from '../../components/ui/skeleton'
import { asFailure } from '../../failure'
import { usePlayer } from '../../hooks/content'
import { resumeFrom, useSaveProgress, useTracking } from '../../hooks/tracking'

const SAVE_EVERY_MS = 10000
const IFRAME_SANDBOX = 'allow-scripts allow-same-origin allow-presentation allow-forms'

export interface StageProps {
  episodeId: string
  title: string
  subtitle: string | null
  isMovie: boolean
  players: PlayerRef[]
  chosen: string | null
  onChoose: (name: string, persist?: boolean) => void
  backTo: string | null
  mediaRef: MediaRef
  autoplay: boolean
  previous: Episode | null
  next: Episode | null
  onPrevious: () => void
  onNext: () => void
}

function Switcher({
  players,
  current,
  onChoose,
  theatre,
}: {
  players: PlayerRef[]
  current: number
  onChoose: (name: string) => void
  theatre?: { on: boolean; toggle: () => void }
}) {
  if (players.length < 2 && !theatre) return null
  return (
    <div className="actions wt-players" role="group" aria-label="Escolher player">
      {players.length > 1 &&
        players.map((option, index) => (
          <Button
            key={option.id}
            small
            aria-pressed={index === current}
            onClick={() => onChoose(option.name)}
          >
            {option.name}
          </Button>
        ))}
      {theatre && (
        <Button small aria-pressed={theatre.on} onClick={theatre.toggle}>
          Modo teatro
        </Button>
      )}
    </div>
  )
}

const brokenCopy = (hasOtherPlayer: boolean, hasNext: boolean): string =>
  hasOtherPlayer
    ? 'O vídeo parou de carregar. Tente de novo ou escolha outro player abaixo.'
    : `Este episódio não está disponível agora. Tente de novo${hasNext ? ', passe para o próximo' : ''} ou volte aos detalhes.`

const episodeLabel = (episode: Episode): string => episode.name ?? episode.title ?? 'Próximo episódio'

function FailureActions({
  players,
  current,
  onChoose,
  next,
  onNext,
  backTo,
  isMovie,
}: {
  players: PlayerRef[]
  current: number
  onChoose: (name: string) => void
  next: Episode | null
  onNext: () => void
  backTo: string | null
  isMovie: boolean
}) {
  const others = players.filter((_, index) => index !== current)
  return (
    <div className="actions wt-fail" role="group" aria-label="O que fazer agora">
      {others.map((option) => (
        <Button key={option.id} small variant="light" onClick={() => onChoose(option.name)}>
          Tentar com {option.name}
        </Button>
      ))}
      {next && (
        <Button small onClick={onNext}>
          Próximo episódio
          <Icon name="right" />
        </Button>
      )}
      {backTo && (
        <Link to="/titulo/$id" params={{ id: backTo }} className="btn btn-ghost btn-sm">
          {isMovie ? 'Detalhes do filme' : 'Voltar para a série'}
        </Link>
      )}
    </div>
  )
}

function StageBody({
  episodeId,
  title,
  subtitle,
  isMovie,
  players,
  chosen,
  onChoose,
  backTo,
  mediaRef,
  autoplay,
  previous,
  next,
  onPrevious,
  onNext,
  frameRef,
  slot,
}: StageProps & { frameRef: RefObject<HTMLElement | null>; slot: HTMLElement | null }) {
  const index = Math.max(
    0,
    players.findIndex((option) => option.name === chosen),
  )
  const player = usePlayer(players[index]?.id ?? null)
  const tracking = useTracking()
  const save = useSaveProgress()
  const [prefs, setPrefs] = usePlayerPrefs()
  const videoRef = useRef<HTMLVideoElement>(null)
  const known = useRef({ position: 0, duration: 0 })
  const lastSave = useRef(0)
  const reopens = useRef(0)
  const autoSwitched = useRef(false)
  const startAt = useRef<number | null>(null)
  const playOnLoad = useRef(autoplay)
  const latest = useRef({ save, mediaRef })
  latest.current = { save, mediaRef }
  const [broken, setBroken] = useState(false)
  const [reopening, setReopening] = useState(false)
  const [generation, setGeneration] = useState(0)
  const [resumedAt, setResumedAt] = useState<number | null>(null)

  const flush = useCallback(() => {
    const { position, duration } = known.current
    if (duration <= 0 || position < 1) return
    lastSave.current = Date.now()
    latest.current.save({ ref: latest.current.mediaRef, positionSec: position, durationSec: duration })
  }, [])

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onHide)
      flush()
    }
  }, [flush])

  const reopen = () => {
    setReopening(true)
    void player.refetch().then(() => {
      setGeneration((value) => value + 1)
      setReopening(false)
    })
  }

  const retry = () => {
    reopens.current = 0
    setBroken(false)
    startAt.current = known.current.position > 1 ? known.current.position : null
    reopen()
  }

  const choose = (nextName: string, persist = true) => {
    if (nextName === players[index]?.name) return
    startAt.current = known.current.position > 1 ? known.current.position : null
    playOnLoad.current = videoRef.current ? !videoRef.current.paused : false
    reopens.current = 0
    setBroken(false)
    onChoose(nextName, persist)
  }

  const finishAndNext = () => {
    const { position, duration } = known.current
    if (completesEpisode(position, duration, videoRef.current?.ended === true))
      known.current = { position: duration, duration }
    flush()
    onNext()
  }

  const handlers = {
    onLoadedMetadata: (video: HTMLVideoElement) => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0
      const fromSaved = startAt.current === null
      const start = startAt.current ?? resumeFrom(tracking, episodeId, duration)
      startAt.current = null
      if (fromSaved && start >= RESUME_MIN_SEC) setResumedAt(start)
      known.current = { position: start, duration }
      if (start > 0) video.currentTime = start
      if (playOnLoad.current) void video.play().catch(() => undefined)
      playOnLoad.current = false
    },
    onTimeUpdate: (video: HTMLVideoElement) => {
      known.current = {
        position: video.currentTime,
        duration: Number.isFinite(video.duration) ? video.duration : 0,
      }
      if (Date.now() - lastSave.current >= SAVE_EVERY_MS) flush()
    },
    onPause: flush,
    onPlay: () => undefined,
    onEnded: () => {
      known.current = { position: known.current.duration, duration: known.current.duration }
      flush()
    },
    onError: (video: HTMLVideoElement) => {
      startAt.current = known.current.position > 1 ? known.current.position : null
      playOnLoad.current = !video.paused
      if (reopens.current < 1) {
        reopens.current += 1
        reopen()
        return
      }
      const other = autoSwitched.current ? undefined : players.find((_, position) => position !== index)
      if (other) {
        autoSwitched.current = true
        choose(other.name, false)
      } else setBroken(true)
    },
  }

  if (players.length === 0)
    return (
      <div className="wt-problem">
        <EmptyState icon="alert" title="Sem player disponível" text="Este título ainda não tem um player." />
      </div>
    )

  const actions = (
    <FailureActions
      players={players}
      current={index}
      onChoose={choose}
      next={next}
      onNext={onNext}
      backTo={backTo}
      isMovie={isMovie}
    />
  )

  if (player.isError)
    return (
      <div className="wt-problem">
        <ProblemState failure={asFailure(player.error)} onRetry={retry} heading="h2" />
        {actions}
      </div>
    )

  if (broken)
    return (
      <div className="wt-problem">
        <section className="state" role="alert">
          <Icon name="alert" />
          <h2>Não deu para reproduzir</h2>
          <p>{brokenCopy(players.length > 1, next !== null)}</p>
          <div className="actions" style={{ justifyContent: 'center' }}>
            <Button variant="mesh" onClick={retry}>
              Tentar de novo
            </Button>
          </div>
        </section>
        {actions}
      </div>
    )

  const data = player.data

  if (!data) return <Skeleton style={{ position: 'absolute', inset: 0, borderRadius: 0 }} />

  if (data.type === 'direct')
    return (
      <VideoPlayer
        key={`${data.streamUrl}#${generation}`}
        frameRef={frameRef}
        videoRef={videoRef}
        src={data.streamUrl}
        title={title}
        subtitle={subtitle}
        isMovie={isMovie}
        players={players}
        playerIndex={index}
        onChoosePlayer={choose}
        onPrevious={previous ? onPrevious : null}
        onNext={next ? onNext : null}
        onAutoNext={next ? finishAndNext : null}
        nextEpisode={next ? { label: episodeLabel(next), thumb: next.thumb } : null}
        handlers={handlers}
        artwork={mediaRef.image}
        backTo={backTo}
        resumedAt={resumedAt}
      >
        {reopening && (
          <div className="wt-reopen" role="status">
            Reabrindo o player…
          </div>
        )}
      </VideoPlayer>
    )

  return (
    <>
      <iframe
        key={data.iframeUrl}
        src={data.iframeUrl}
        title={subtitle ? `${title}, ${subtitle}` : title}
        sandbox={IFRAME_SANDBOX}
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
        loading="lazy"
        referrerPolicy="no-referrer"
      />
      {slot &&
        createPortal(
          <Switcher
            players={players}
            current={index}
            onChoose={choose}
            theatre={{ on: prefs.theatre, toggle: () => setPrefs({ theatre: !prefs.theatre }) }}
          />,
          slot,
        )}
    </>
  )
}

export function Stage(props: StageProps) {
  const frameRef = useRef<HTMLDivElement>(null)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  return (
    <>
      <div ref={frameRef} className="stage">
        <StageBody key={props.episodeId} {...props} frameRef={frameRef} slot={slot} />
      </div>
      <div ref={setSlot} className="wt-slot" />
    </>
  )
}
