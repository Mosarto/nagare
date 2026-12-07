import { useNavigate, useSearch } from '@tanstack/react-router'
import { FavouriteOrder, parseOrder, sortSaved } from '../../../controllers/library'
import type { Favourite } from '../../../models/tracking'
import { focusKey, focusRestored, keepFocusNear } from '../../components/library/focus'
import { LibraryEmpty } from '../../components/library/library-empty'
import { RemoveButton } from '../../components/library/remove-button'
import { SurpriseButton } from '../../components/library/surprise-button'
import { Grid } from '../../components/media/grid'
import { PageHeading } from '../../components/media/page-heading'
import { PosterCard } from '../../components/media/poster-card'
import { Button, ButtonLink } from '../../components/ui/button'
import { Icon } from '../../components/ui/icon'
import { useToast } from '../../components/ui/toast'
import { useDocumentTitle } from '../../hooks/document-title'
import { useRemoveSaved, useRestoreSaved, useTracking } from '../../hooks/tracking'
import '../../components/library/library.css'

const ORDERS = [
  { order: FavouriteOrder.Recent, label: 'Recentes' },
  { order: FavouriteOrder.Alphabetical, label: 'A a Z' },
] as const

export default function SavedScreen() {
  useDocumentTitle('Minha lista')
  const tracking = useTracking()
  const search = useSearch({ from: '/minha-lista' })
  const navigate = useNavigate()
  const remove = useRemoveSaved()
  const restore = useRestoreSaved()
  const toast = useToast()
  const undo = (text: string, restore: () => void) => toast(text, { label: 'Desfazer', onClick: restore })
  const order = parseOrder(search.ordem)
  const items = sortSaved(tracking, order)

  const take = (item: Favourite, button: HTMLElement) => {
    keepFocusNear(button)
    remove(item.id)
    undo(`${item.title ?? 'Título'} saiu da sua lista.`, () => {
      restore(item)
      focusRestored(item.id)
    })
  }

  return (
    <>
      <PageHeading title="Minha lista" pageKey="saved" />
      {items.length === 0 ? (
        <LibraryEmpty
          icon="heart"
          title="Sua lista está vazia"
          text="Abra um título e use Minha lista para guardá-lo aqui e achar de novo quando quiser."
        >
          <ButtonLink variant="mesh" to="/animes">
            <Icon name="tv" />
            Explorar animes
          </ButtonLink>
          <ButtonLink to="/generos">Ver gêneros</ButtonLink>
          <SurpriseButton variant="ghost" />
        </LibraryEmpty>
      ) : (
        <>
          <div className="lib-bar">
            <p className="lib-count" aria-live="polite">
              {items.length === 1 ? '1 título' : `${items.length} títulos`}
            </p>
            <div className="lib-sort" role="group" aria-label="Ordenar por">
              {ORDERS.map((option) => (
                <Button
                  key={option.order}
                  small
                  aria-pressed={order === option.order}
                  onClick={() =>
                    void navigate({
                      to: '/minha-lista',
                      search: option.order === FavouriteOrder.Alphabetical ? { ordem: 'az' } : {},
                      replace: true,
                    })
                  }
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
          <Grid>
            {items.map((item) => (
              <li key={item.id} className="lib-item" {...focusKey(item.id)}>
                <PosterCard card={{ ...item, tags: [] }} />
                <RemoveButton
                  label={`Remover ${item.title ?? 'título'} da Minha lista`}
                  onRemove={(button) => take(item, button)}
                />
              </li>
            ))}
          </Grid>
        </>
      )}
    </>
  )
}
