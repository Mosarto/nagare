import { useId } from 'react'
import { SurpriseButton } from '../../components/library/surprise-button'
import { ButtonLink } from '../../components/ui/button'

export function SurpriseBlock() {
  const headingId = useId()
  return (
    <section className="surprise" aria-labelledby={headingId}>
      <div>
        <h2 id={headingId}>Sem ideia do que assistir?</h2>
        <p>Sorteamos um anime do catálogo para você, sem repetir o último que sugerimos.</p>
      </div>
      <div className="actions">
        <SurpriseButton />
        <ButtonLink to="/generos">Ver gêneros</ButtonLink>
      </div>
    </section>
  )
}
