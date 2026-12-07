import { type ReactNode, useId } from 'react'
import { MeshLayer } from '../../mesh/layer'
import { ArtImage } from './art-image'

interface BandProps {
  kicker?: string
  title: string
  text?: string
  image?: string | null
  posters?: readonly (string | null)[]
  children: ReactNode
}

export function Band({ kicker, title, text, image, posters, children }: BandProps) {
  const headingId = useId()
  const fan = (posters ?? []).filter((poster): poster is string => !!poster).slice(0, 3)
  return (
    <section className="band mesh-host" aria-labelledby={headingId}>
      <MeshLayer radius="1.5rem" />
      <div className="band-in">
        {kicker && <p className="band-kicker">{kicker}</p>}
        <h2 id={headingId} className="band-title">
          {title}
        </h2>
        {text && <p className="band-text">{text}</p>}
        <div className="actions">{children}</div>
      </div>
      {fan.length > 0 && (
        <span className="fan" aria-hidden="true">
          {fan.map((poster) => (
            <span key={poster} className="fp">
              <img
                src={poster}
                alt=""
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                width={200}
                height={300}
              />
            </span>
          ))}
        </span>
      )}
      {image !== undefined && (
        <span className="band-art poster wide" aria-hidden="true">
          <ArtImage src={image} width={640} height={360} />
        </span>
      )}
    </section>
  )
}
