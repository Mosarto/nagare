import { useRouterState } from '@tanstack/react-router'
import { type ReactNode, useEffect, useState } from 'react'
import { nextCameFrom, placeOf, type Section } from '../../../controllers/nav'
import type { TitleKind } from '../../../models/content'
import { useRemoteSignOut, useSessionRenewal } from '../../hooks/session'
import { rememberOrigin } from '../../lib/origin'
import { MeshLayer } from '../../mesh/layer'
import { MeshMark } from '../../mesh/mark'
import { BrandLink } from './brand-link'
import { ContextBar } from './context-bar'
import { Footer } from './footer'
import { Nav } from './nav'
import { SearchField } from './search-field'
import { SubNav } from './sub-nav'
import './shell.css'

let cameFrom: Section | null = null

function SessionKeeper() {
  useSessionRenewal()
  useRemoteSignOut()
  const href = useRouterState({ select: (state) => state.location.href })
  useEffect(() => rememberOrigin(href), [href])
  return null
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [kind, setKind] = useState<TitleKind | null>(null)
  const place = placeOf(pathname, kind, cameFrom)
  const watching = pathname.startsWith('/assistir/')
  const inContent = watching || pathname.startsWith('/titulo/')

  useEffect(() => {
    cameFrom = nextCameFrom(cameFrom, place)
  }, [place])

  return (
    <div className="app">
      <a href="#main" className="skip">
        <MeshLayer radius="0.5rem" />
        Ir para o conteúdo
      </a>
      <SessionKeeper />
      <Nav place={place} />
      <div className="col">
        <header className="bar">
          <BrandLink className="bar-brand">
            <MeshMark />
          </BrandLink>
          <SearchField />
        </header>
        <SubNav pathname={pathname} />
        {inContent && <ContextBar watching={watching} section={place.section} onKind={setKind} />}
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <Footer />
      </div>
    </div>
  )
}
