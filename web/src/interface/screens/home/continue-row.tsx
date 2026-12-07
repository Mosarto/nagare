import { Link } from '@tanstack/react-router'
import { useId } from 'react'
import { spokenCode } from '../../../controllers/episode-heading'
import { type ContinueCard, describeRemaining } from '../../../controllers/library'
import { focusKey, focusRestored, keepFocusNear } from '../../components/library/focus'
import { RemoveButton } from '../../components/library/remove-button'
import { ArtImage } from '../../components/media/art-image'
import { Row } from '../../components/media/row'
import { Icon } from '../../components/ui/icon'
import { useToast } from '../../components/ui/toast'
import { useContinueCards } from '../../hooks/library'
import { useDismissContinue, useRestoreContinue } from '../../hooks/tracking'
import { MeshProgress, MeshWindow } from '../../mesh/window'

const MAX_CARDS = 20
const FEATURED_MAX = 2

function Episode({ card }: { card: ContinueCard }) {
  const left = card.next ? null : describeRemaining(card.remainingSec)
  return (
    <>
      <span className="cc-ep">
        {card.code && <span className="cc-code">{card.code}</span>}
        {card.episode && (
          <span className="cc-name" title={card.episode}>
            {card.episode}
          </span>
        )}
      </span>
      {card.next ? (
        <span className="cc-next">Próximo episódio</span>
      ) : (
        left && <span className="cc-left">{left}</span>
      )}
    </>
  )
}

function Tile({
  card,
  onRemove,
}: {
  card: ContinueCard
  onRemove: (card: ContinueCard, button: HTMLElement) => void
}) {
  const left = card.next ? 'próximo episódio' : describeRemaining(card.remainingSec)
  const label = [card.series, spokenCode(card.code), card.episode, left].filter(Boolean).join(', ')
  return (
    <div className="lib-item" {...focusKey(card.key)}>
      <Link
        to="/assistir/$id"
        params={{ id: card.id }}
        state={{ ...(card.seriesId ? { series: card.seriesId } : {}), play: true }}
        className="card"
        aria-label={label}
      >
        <span className="pw">
          <span className="poster wide">
            <ArtImage src={card.image} width={640} height={360} />
            <span className="hov">
              <i>
                <Icon name="play" />
              </i>
            </span>
            {card.ratio > 0 && <MeshProgress value={card.ratio} label="Progresso assistido" />}
          </span>
        </span>
        <span className="cap">
          <b title={card.series}>{card.series}</b>
          <Episode card={card} />
        </span>
      </Link>
      <RemoveButton
        label={`Remover ${card.series} de Continuar assistindo`}
        onRemove={(button) => onRemove(card, button)}
      />
    </div>
  )
}

function Featured({
  card,
  onRemove,
}: {
  card: ContinueCard
  onRemove: (card: ContinueCard, button: HTMLElement) => void
}) {
  const left = card.next ? 'Próximo episódio' : describeRemaining(card.remainingSec)
  const label = [card.series, spokenCode(card.code), card.episode, left].filter(Boolean).join(', ')
  return (
    <li className="lib-item cf" {...focusKey(card.key)}>
      <Link
        to="/assistir/$id"
        params={{ id: card.id }}
        state={{ ...(card.seriesId ? { series: card.seriesId } : {}), play: true }}
        className="cf-card"
        aria-label={label}
      >
        <span className="cf-art poster wide">
          <ArtImage src={card.image} width={640} height={360} />
          {card.ratio > 0 && <MeshProgress value={card.ratio} label="Progresso assistido" />}
        </span>
        <span className="cf-body">
          <b title={card.series}>{card.series}</b>
          <span className="cf-ep">
            {card.code && <span className="cc-code">{card.code}</span>}
            {card.episode && <span title={card.episode}>{card.episode}</span>}
          </span>
          {left && <span className={card.next ? 'cc-next' : 'cc-left'}>{left}</span>}
          <MeshWindow as="span" className="btn btn-mesh btn-sm cf-go" radius="0.75rem">
            <Icon name="play" />
            Continuar
          </MeshWindow>
        </span>
      </Link>
      <RemoveButton
        label={`Remover ${card.series} de Continuar assistindo`}
        onRemove={(button) => onRemove(card, button)}
      />
    </li>
  )
}

export function ContinueRow() {
  const cards = useContinueCards().slice(0, MAX_CARDS)
  const dismiss = useDismissContinue()
  const restore = useRestoreContinue()
  const toast = useToast()
  const undo = (text: string, restore: () => void) => toast(text, { label: 'Desfazer', onClick: restore })

  const remove = (card: ContinueCard, button: HTMLElement) => {
    keepFocusNear(button)
    dismiss(card.key)
    undo(`${card.series} saiu de Continuar assistindo.`, () => {
      restore(card.key)
      focusRestored(card.key)
    })
  }

  const headingId = useId()
  const historyLink = (
    <Link to="/historico" className="all" aria-label="Ver histórico completo">
      Histórico
      <Icon name="right" />
    </Link>
  )

  if (cards.length > 0 && cards.length <= FEATURED_MAX)
    return (
      <section aria-labelledby={headingId} className="cf-section">
        <div className="row-h">
          <div className="row-t">
            <h2 id={headingId}>Continuar assistindo</h2>
          </div>
          {historyLink}
        </div>
        <ul className="cf-list">
          {cards.map((card) => (
            <Featured key={card.key} card={card} onRemove={remove} />
          ))}
        </ul>
      </section>
    )

  return (
    <Row title="Continuar assistindo" wide action={historyLink}>
      {cards.map((card) => (
        <Tile key={card.key} card={card} onRemove={remove} />
      ))}
    </Row>
  )
}
