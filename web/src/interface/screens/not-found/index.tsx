import { NotFoundState } from '../../components/states/not-found-state'
import { useDocumentTitle } from '../../hooks/document-title'

export function NotFoundScreen() {
  useDocumentTitle('Página não encontrada')
  return (
    <NotFoundState
      code="404"
      title="Essa página saiu do ar"
      text="O endereço pode estar errado ou o título foi removido. Volte para o início ou procure pelo nome."
    />
  )
}

export default NotFoundScreen
