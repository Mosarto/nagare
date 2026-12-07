import { Link } from '@tanstack/react-router'
import { featuredGenres } from '../../../controllers/genres'
import { useSession } from '../../hooks/session'
import { useSingleKeyShortcuts } from '../../hooks/shortcut-prefs'
import { MeshLayer } from '../../mesh/layer'
import { MeshMark } from '../../mesh/mark'
import { Icon } from '../ui/icon'
import { OPEN_SHORTCUTS_EVENT } from '../ui/shortcuts-sheet'

const FOOTER_GENRES = featuredGenres(5)

function backToTop() {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
  document.getElementById('main')?.focus({ preventScroll: true })
}

export function Footer() {
  const { user } = useSession()
  const { enabled: keys } = useSingleKeyShortcuts()
  return (
    <footer className="footer">
      <span aria-hidden className="foot-line mesh-host">
        <MeshLayer radius="0" />
      </span>
      <div className="foot-in">
        <div className="foot-grid">
          <section className="foot-brand" aria-labelledby="foot-brand">
            <p id="foot-brand" className="foot-name">
              <MeshMark />
              <span translate="no">Nagare</span>
            </p>
            <p>Animes e filmes para assistir online, direto no navegador, sem complicação.</p>
            {keys && (
              <p className="foot-keys">
                Atalhos: <kbd>/</kbd> abre a busca e <kbd>?</kbd> mostra todos os atalhos.
              </p>
            )}
          </section>
          <nav aria-labelledby="foot-explore">
            <p id="foot-explore" className="foot-h">
              Explorar
            </p>
            <ul>
              <li>
                <Link to="/">Início</Link>
              </li>
              <li>
                <Link to="/animes">Animes</Link>
              </li>
              <li>
                <Link to="/filmes">Filmes</Link>
              </li>
              <li>
                <Link to="/minha-lista">Minha lista</Link>
              </li>
              <li>
                <Link to="/historico">Histórico</Link>
              </li>
            </ul>
          </nav>
          <nav aria-labelledby="foot-cats">
            <p id="foot-cats" className="foot-h">
              Gêneros
            </p>
            <ul>
              {FOOTER_GENRES.map((genre) => (
                <li key={genre.slug}>
                  <Link to="/categoria/$slug" params={{ slug: genre.slug }}>
                    {genre.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/generos">Todos os gêneros</Link>
              </li>
            </ul>
          </nav>
          <nav aria-labelledby="foot-account">
            <p id="foot-account" className="foot-h">
              Conta
            </p>
            <ul>
              <li>
                <Link to="/configuracoes">{user ? 'Conta e configurações' : 'Configurações'}</Link>
              </li>
              {!user && (
                <>
                  <li>
                    <Link to="/entrar">Entrar</Link>
                  </li>
                  <li>
                    <Link to="/criar-conta">Criar conta</Link>
                  </li>
                </>
              )}
            </ul>
          </nav>
        </div>
        <div className="foot-base">
          <p>
            Seu progresso, histórico e lista ficam só neste aparelho. Entrar na conta é opcional.
            <span className="foot-year"> © {new Date().getFullYear()} Nagare</span>
          </p>
          <div className="foot-actions">
            <button
              type="button"
              className="foot-top"
              onClick={() => window.dispatchEvent(new Event(OPEN_SHORTCUTS_EVENT))}
            >
              Atalhos de teclado
            </button>
            <button type="button" className="foot-top" onClick={backToTop}>
              <Icon name="up" />
              Voltar ao topo
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}
