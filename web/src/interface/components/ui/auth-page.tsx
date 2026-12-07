import type { ReactNode } from 'react'
import { MeshMark } from '../../mesh/mark'
import { MeshText } from '../../mesh/text'
import { Kicker } from './kicker'

const POINTS = [
  'Tudo funciona sem conta: buscar, assistir e favoritar.',
  'Hoje o seu acompanhamento fica somente neste dispositivo.',
  'No futuro, a conta vai sincronizá-lo entre os seus aparelhos.',
]

interface Props {
  title: string
  intro: string
  footer: ReactNode
  note?: string
  children: ReactNode
}

export function AuthPage({ title, intro, footer, note, children }: Props) {
  return (
    <div className="auth">
      <section className="auth-intro" aria-labelledby="auth-title">
        <MeshMark className="auth-mark" />
        <Kicker>Conta opcional</Kicker>
        <h1 id="auth-title" className="display">
          <MeshText>{title}</MeshText>
        </h1>
        <p className="syn">{intro}</p>
        <ul className="auth-points">
          {POINTS.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>
      <div className="auth-card">
        {children}
        {note && <p className="auth-note">{note}</p>}
        <p className="auth-foot">{footer}</p>
      </div>
    </div>
  )
}
