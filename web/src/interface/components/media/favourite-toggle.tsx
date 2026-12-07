import { checkFavourite, useToggleFavourite, useTracking } from '../../hooks/tracking'
import { Icon } from '../ui/icon'
import { useToast } from '../ui/toast'
import type { CardData } from './poster-card'

export function FavouriteToggle({ card }: { card: CardData }) {
  const tracking = useTracking()
  const toggle = useToggleFavourite()
  const toast = useToast()
  const saved = checkFavourite(tracking, card.id)
  const name = card.title ?? 'Título'
  return (
    <button
      type="button"
      className="card-fav"
      tabIndex={-1}
      data-skip-tab=""
      aria-pressed={saved}
      aria-label={saved ? `Remover ${name} da Minha lista` : `Adicionar ${name} à Minha lista`}
      title={saved ? 'Remover da Minha lista' : 'Adicionar à Minha lista'}
      onClick={() => {
        toggle({
          id: card.id,
          title: card.title,
          subtitle: card.subtitle,
          image: card.image,
          audio: card.audio ?? null,
        })
        toast(saved ? `${name} saiu da Minha lista` : `${name} entrou na Minha lista`)
      }}
    >
      <Icon name={saved ? 'check' : 'plus'} />
    </button>
  )
}
