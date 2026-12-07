import { type FocusEvent, type KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react'
import { describeEpisode, describeTitle, findContinueTarget } from '../../../controllers/title'
import type { Slide } from '../../../models/content'
import { Button, ButtonLink } from '../../components/ui/button'
import { Icon } from '../../components/ui/icon'
import { Skeleton } from '../../components/ui/skeleton'
import { useToast } from '../../components/ui/toast'
import { useTitle } from '../../hooks/content'
import { checkFavourite, useToggleFavourite, useTracking } from '../../hooks/tracking'
import { MeshLayer } from '../../mesh/layer'

const PRELOAD_MS = 5000

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return reduced
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
      <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
    </svg>
  )
}

interface SlideViewProps {
  slide: Slide
  position: number
  total: number
  active: boolean
}

function SlideView({ slide, position, total, active }: SlideViewProps) {
  const detail = useTitle(slide.id)
  const name = detail.data?.title ?? slide.title
  const genres = detail.data?.genres ?? []
  const synopsis = detail.data?.synopsis
  const pending = detail.isPending && !name
  const tracking = useTracking()
  const toggle = useToggleFavourite()
  const toast = useToast()
  const saved = checkFavourite(tracking, slide.id)
  const target = detail.data ? findContinueTarget(detail.data, tracking) : null
  const playId =
    target?.place.episode.id ?? (detail.data ? describeTitle(detail.data).first?.id : null) ?? null
  const onSave = () => {
    const title = detail.data
    if (!title) return
    toggle({ id: title.id, title: title.title, subtitle: title.subtitle, image: title.cover })
    toast(
      saved
        ? `${title.title ?? 'Título'} saiu da Minha lista`
        : `${title.title ?? 'Título'} entrou na Minha lista`,
    )
  }
  return (
    <article
      className={`hero carousel-slide${active ? ' is-on' : ''}`}
      role="group"
      aria-roledescription="slide"
      aria-label={`${position + 1} de ${total}${name ? `: ${name}` : ''}`}
      inert={!active}
    >
      <div className="hero-art">
        {slide.image && (
          <>
            <img
              className="hero-fill"
              src={slide.image}
              alt=""
              referrerPolicy="no-referrer"
              decoding="async"
              width={1030}
              height={463}
            />
            <img
              className="hero-main"
              src={slide.image}
              alt=""
              referrerPolicy="no-referrer"
              fetchPriority={position === 0 ? 'high' : 'auto'}
              loading={position === 0 ? 'eager' : 'lazy'}
              decoding="async"
              width={1030}
              height={463}
            />
          </>
        )}
      </div>
      <div className="scrim" />
      <div className="hero-copy">
        {pending ? <Skeleton className="hero-name-skeleton" /> : name && <h2 className="display">{name}</h2>}
        {genres.length > 0 && <p className="meta">{genres.slice(0, 4).join(' · ')}</p>}
        {synopsis && <p className="syn clamp">{synopsis}</p>}
        <div className="actions">
          {playId ? (
            <ButtonLink
              variant="mesh"
              to="/assistir/$id"
              params={{ id: playId }}
              state={{ series: slide.id, play: true }}
            >
              <Icon name="play" />
              {target ? `Continuar ${describeEpisode(target.place)}` : 'Assistir'}
            </ButtonLink>
          ) : (
            <ButtonLink variant="mesh" to="/titulo/$id" params={{ id: slide.id }}>
              <Icon name="play" />
              Assistir
            </ButtonLink>
          )}
          <Button quiet aria-pressed={saved} disabled={!detail.data} onClick={onSave}>
            <Icon name={saved ? 'check' : 'plus'} />
            Minha lista
          </Button>
        </div>
      </div>
    </article>
  )
}

export function Hero({ slides }: { slides: Slide[] }) {
  const total = slides.length
  const reduced = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([0]))
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const dots = useRef<HTMLDivElement>(null)

  const reveal = useCallback((position: number) => {
    setSeen((current) => (current.has(position) ? current : new Set(current).add(position)))
  }, [])

  const go = useCallback(
    (to: number) => {
      const next = (to + total) % total
      reveal(next)
      setIndex(next)
    },
    [reveal, total],
  )

  const running = total > 1 && !reduced && !paused && !held

  useEffect(() => {
    if (!running) return
    const preload = setTimeout(() => reveal((index + 1) % total), PRELOAD_MS)
    return () => clearTimeout(preload)
  }, [running, index, total, reveal])

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || total < 2) return
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    if (!(event.target as HTMLElement).closest('.carousel-ctl')) return
    event.preventDefault()
    const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + total) % total
    go(next)
    dots.current?.querySelectorAll<HTMLElement>('button')[next]?.focus()
  }

  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false)
  }

  if (total === 0) return null

  return (
    <section
      className="carousel"
      data-run={running ? 'on' : 'off'}
      aria-roledescription="carousel"
      aria-label="Em destaque"
      onKeyDown={onKeyDown}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={onBlur}
    >
      <div className="carousel-slides" aria-live={running ? 'off' : 'polite'}>
        {slides.map((slide, position) =>
          seen.has(position) ? (
            <SlideView
              key={slide.id}
              slide={slide}
              position={position}
              total={total}
              active={position === index}
            />
          ) : (
            <div key={slide.id} className="hero carousel-slide" aria-hidden="true" />
          ),
        )}
      </div>
      {total > 1 && (
        <div className="carousel-ctl">
          <button type="button" className="ibtn" aria-label="Destaque anterior" onClick={() => go(index - 1)}>
            <Icon name="left" />
          </button>
          <div ref={dots} className="dots" role="group" aria-label="Escolher destaque">
            {slides.map((slide, position) => (
              <button
                key={slide.id}
                type="button"
                className="dot"
                aria-label={`Destaque ${position + 1} de ${total}`}
                aria-current={position === index ? 'true' : undefined}
                tabIndex={position === index ? 0 : -1}
                onClick={() => go(position)}
              >
                <i className="dot-track">
                  {position < index && (
                    <i className="dot-fill done mesh-host">
                      <MeshLayer radius="62.4375rem" />
                    </i>
                  )}
                  {position === index && (
                    <i className="dot-fill mesh-host" onAnimationEnd={() => running && go(index + 1)}>
                      <MeshLayer radius="62.4375rem" />
                    </i>
                  )}
                </i>
              </button>
            ))}
          </div>
          <button type="button" className="ibtn" aria-label="Próximo destaque" onClick={() => go(index + 1)}>
            <Icon name="right" />
          </button>
          {!reduced && (
            <button
              type="button"
              className="ibtn"
              aria-pressed={paused}
              aria-label={paused ? 'Retomar rotação' : 'Pausar rotação'}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? <Icon name="play" /> : <PauseIcon />}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
