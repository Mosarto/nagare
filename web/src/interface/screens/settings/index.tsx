import { useEffect, useState } from 'react'
import { SPEEDS, speedLabel } from '../../../controllers/player-rules'
import { parsePrimaryColor } from '../../../controllers/theme'
import { DEFAULT_PLAYER_PREFS } from '../../../models/player-prefs'
import { DEFAULT_PRIMARY } from '../../../models/theme'
import { usePlayerPrefs } from '../../components/player/use-player-prefs'
import { Button, ButtonLink } from '../../components/ui/button'
import { FormField } from '../../components/ui/form-field'
import { Icon } from '../../components/ui/icon'
import { OPEN_SHORTCUTS_EVENT } from '../../components/ui/shortcuts-sheet'
import { useToast } from '../../components/ui/toast'
import { useDeviceData, useRecentSearchCount } from '../../hooks/device-data'
import { useDocumentTitle } from '../../hooks/document-title'
import { useLogout, useSession } from '../../hooks/session'
import { useSingleKeyShortcuts } from '../../hooks/shortcut-prefs'
import { useTracking } from '../../hooks/tracking'
import { MeshText } from '../../mesh/text'
import { MeshProgress, MeshWindow } from '../../mesh/window'
import { useTheme } from '../../theme'
import { ConfirmAction } from './confirm-action'
import { TransferData } from './transfer-data'

const SWATCHES = [
  { hex: '#5433eb', name: 'Violeta' },
  { hex: '#e11d48', name: 'Carmim' },
  { hex: '#f97316', name: 'Laranja' },
  { hex: '#16a34a', name: 'Verde' },
  { hex: '#0ea5e9', name: 'Azul' },
  { hex: '#ec4899', name: 'Rosa' },
]

const APPLY_DELAY_MS = 200
const HEX_PAUSE_MS = 900

const asHex = (text: string) => parsePrimaryColor(text.trim().startsWith('#') ? text : `#${text.trim()}`)

function Preview() {
  return (
    <div className="preview" aria-hidden="true">
      <MeshWindow as="span" className="btn btn-mesh" radius="0.75rem">
        <Icon name="play" />
        Assistir
      </MeshWindow>
      <MeshWindow as="span" className="preview-dot">
        <Icon name="home" />
      </MeshWindow>
      <span className="preview-poster" />
      <MeshProgress value={0.62} label="Exemplo de progresso" />
      <div className="preview-bits">
        <MeshWindow as="span" className="preview-tab">
          Temporada 1
        </MeshWindow>
        <span className="chips">
          <span>Ação</span>
        </span>
        <span className="preview-link">Ver tudo</span>
        <span className="preview-field">Campo em foco</span>
      </div>
    </div>
  )
}

function ColourSection() {
  const { theme, setPrimary, resetPrimary } = useTheme()
  const toast = useToast()
  const [text, setText] = useState(theme.primary)
  const parsed = asHex(text)
  const [settled, setSettled] = useState(text)

  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), HEX_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [text])

  useEffect(() => {
    if (!parsed || parsed === theme.primary) return
    const timer = setTimeout(() => setPrimary(parsed), APPLY_DELAY_MS)
    return () => clearTimeout(timer)
  }, [parsed, theme.primary, setPrimary])

  const choose = (hex: string) => {
    setText(hex)
    setPrimary(hex)
  }

  return (
    <section className="panel" aria-labelledby="colour">
      <h2 id="colour" className="stamp panel-title">
        Cor principal
      </h2>
      <p className="syn">
        Os destaques do site (botões, a navegação, as barras de progresso, os links e os campos em foco) usam
        esta cor. A escolha fica salva neste dispositivo.
      </p>
      <div className="swatches" role="group" aria-label="Cores prontas">
        {SWATCHES.map((swatch) => (
          <button
            key={swatch.hex}
            type="button"
            className="swatch"
            aria-label={swatch.name}
            title={swatch.name}
            aria-pressed={theme.primary === swatch.hex}
            style={{ background: swatch.hex }}
            onClick={() => {
              choose(swatch.hex)
              toast(`Cor ${swatch.name.toLowerCase()} aplicada.`)
            }}
          />
        ))}
      </div>
      <FormField
        label="Código hexadecimal"
        name="primary"
        value={text}
        maxLength={7}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => setText(event.target.value)}
        live="polite"
        onBlur={() => {
          setSettled(text)
          if (parsed) setText(parsed)
        }}
        hint="Exemplo: #5433eb. Use o seletor à direita para escolher a cor."
        error={
          parsed || text.trim() === '' || settled !== text ? null : 'Use um código como #5433eb (6 dígitos).'
        }
        trailing={
          <input
            type="color"
            className="field-color"
            aria-label="Seletor de cor"
            value={parsed ?? theme.primary}
            onChange={(event) => choose(event.target.value)}
          />
        }
      />
      <h3 className="panel-sub">Pré-visualização</h3>
      <Preview />
      <p className="hint">
        Cores muito escuras ou muito claras são ajustadas para que o texto sobre a cor continue legível; o
        texto muda para claro ou escuro conforme a cor.
      </p>
      <div className="actions">
        <Button
          small
          disabled={theme.primary === DEFAULT_PRIMARY}
          onClick={() => {
            resetPrimary()
            setText(DEFAULT_PRIMARY)
            toast('Cor padrão restaurada.')
          }}
        >
          Restaurar padrão
        </Button>
      </div>
    </section>
  )
}

function MotionSection() {
  const { paused, setPaused } = useTheme()
  return (
    <section className="panel" aria-labelledby="motion">
      <h2 id="motion" className="stamp panel-title">
        Movimento
      </h2>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          aria-checked={paused}
          checked={paused}
          onChange={(event) => setPaused(event.target.checked)}
        />
        <span>
          <b>Pausar a animação das cores</b>
          <small>
            Os destaques ficam parados em uma imagem fixa. Com a opção de menos movimento do sistema ativada,
            a animação já fica parada.
          </small>
        </span>
      </label>
    </section>
  )
}

function PlaybackSection() {
  const [prefs, setPrefs] = usePlayerPrefs()
  const shortcuts = useSingleKeyShortcuts()
  const toast = useToast()
  const volume = prefs.muted ? 0 : Math.round(prefs.volume * 100)
  const volumeIsDefault = prefs.volume === DEFAULT_PLAYER_PREFS.volume && !prefs.muted
  return (
    <section className="panel" aria-labelledby="playback">
      <h2 id="playback" className="stamp panel-title">
        Reprodução
      </h2>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          aria-checked={prefs.autoplayNext}
          checked={prefs.autoplayNext}
          onChange={(event) => setPrefs({ autoplayNext: event.target.checked })}
        />
        <span>
          <b>Passar para o próximo episódio</b>
          <small>
            Ao chegar ao fim, o próximo episódio abre depois de uma contagem de 8 segundos, que você pode
            cancelar.
          </small>
        </span>
      </label>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          aria-checked={prefs.theatre}
          checked={prefs.theatre}
          onChange={(event) => setPrefs({ theatre: event.target.checked })}
        />
        <span>
          <b>Abrir no modo teatro</b>
          <small>O player ocupa a largura toda da página, com a lista de episódios logo abaixo.</small>
        </span>
      </label>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          aria-checked={shortcuts.enabled}
          checked={shortcuts.enabled}
          onChange={(event) => shortcuts.setEnabled(event.target.checked)}
        />
        <span>
          <b>Atalhos de teclado de uma tecla</b>
          <small>
            Teclas soltas como K, J, L, M, F e / controlam o player e o site. Desligue se elas atrapalham o
            seu leitor de tela ou o seu teclado.
          </small>
        </span>
      </label>
      <div className="setting-row">
        <div className="setting-text">
          <b>Lista de atalhos</b>
          <small>Veja todas as teclas, mesmo com os atalhos de uma tecla desligados.</small>
        </div>
        <Button small onClick={() => window.dispatchEvent(new Event(OPEN_SHORTCUTS_EVENT))}>
          Ver atalhos
        </Button>
      </div>
      <div className="setting-row">
        <label htmlFor="playback-speed" className="setting-text">
          <b>Velocidade padrão</b>
          <small>Vale para todos os vídeos e muda também quando você troca no player.</small>
        </label>
        <select
          id="playback-speed"
          className="select"
          value={prefs.speed}
          onChange={(event) => setPrefs({ speed: Number(event.target.value) })}
        >
          {SPEEDS.map((speed) => (
            <option key={speed} value={speed}>
              {speedLabel(speed)}
            </option>
          ))}
        </select>
      </div>
      <div className="setting-row">
        <div className="setting-text">
          <b>Volume lembrado</b>
          <small>
            {prefs.muted ? 'Mudo' : `${volume}%`}. O player começa neste volume em todos os vídeos.
          </small>
        </div>
        <Button
          small
          disabled={volumeIsDefault}
          onClick={() => {
            setPrefs({ volume: DEFAULT_PLAYER_PREFS.volume, muted: false })
            toast('Volume restaurado para 100%.')
          }}
        >
          Restaurar volume
        </Button>
      </div>
    </section>
  )
}

function AccountSection() {
  const { user, loading } = useSession()
  const logout = useLogout()
  const toast = useToast()
  return (
    <section className="panel" aria-labelledby="account">
      <h2 id="account" className="stamp panel-title">
        Conta
      </h2>
      {user ? (
        <>
          <p className="syn">
            Conectado como <b className="who">{user.email}</b>. Por enquanto a conta só identifica você; o
            acompanhamento continua neste dispositivo.
          </p>
          <div className="actions">
            <Button
              small
              disabled={logout.isPending}
              onClick={() => logout.mutate(undefined, { onSuccess: () => toast('Você saiu da conta.') })}
            >
              Sair
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="syn">
            {loading
              ? 'Verificando a sua sessão…'
              : 'Você está navegando sem conta, e está tudo bem: tudo funciona. Uma conta é opcional e servirá para sincronizar o acompanhamento no futuro.'}
          </p>
          <div className="actions">
            <ButtonLink small variant="mesh" to="/entrar">
              Entrar
            </ButtonLink>
            <ButtonLink small to="/criar-conta">
              Criar conta
            </ButtonLink>
          </div>
        </>
      )}
    </section>
  )
}

function DataSection() {
  const toast = useToast()
  const tracking = useTracking()
  const data = useDeviceData()
  const [prefs] = usePlayerPrefs()
  const shortcuts = useSingleKeyShortcuts()
  const recent = useRecentSearchCount()
  const watched = tracking.history.length
  const favourites = tracking.favourites.length
  const prefsChanged =
    !shortcuts.enabled ||
    (Object.keys(DEFAULT_PLAYER_PREFS) as (keyof typeof DEFAULT_PLAYER_PREFS)[]).some(
      (key) => prefs[key] !== DEFAULT_PLAYER_PREFS[key],
    )
  return (
    <section className="panel" aria-labelledby="data">
      <h2 id="data" className="stamp panel-title">
        Dados neste dispositivo
      </h2>
      <p className="syn">
        Guardamos aqui o que você assistiu, os seus favoritos, as buscas recentes, as preferências do player,
        a cor e o movimento, e uma cópia temporária do catálogo (até 24 horas) para abrir mais rápido. Nada
        disso é enviado para outro lugar.
      </p>
      <ConfirmAction
        title="Histórico de exibição"
        description={
          watched
            ? `${watched} ${watched === 1 ? 'item' : 'itens'} e o progresso dos vídeos.`
            : 'Nada para limpar.'
        }
        actionLabel="Limpar histórico"
        confirmLabel="Sim, limpar"
        disabled={watched === 0}
        onConfirm={() => {
          data.clearHistory()
          toast('Histórico limpo.')
        }}
      />
      <ConfirmAction
        title="Favoritos"
        description={
          favourites ? `${favourites} ${favourites === 1 ? 'título' : 'títulos'}.` : 'Nada para limpar.'
        }
        actionLabel="Limpar favoritos"
        confirmLabel="Sim, limpar"
        disabled={favourites === 0}
        onConfirm={() => {
          data.clearFavourites()
          toast('Favoritos limpos.')
        }}
      />
      <ConfirmAction
        title="Buscas recentes"
        description={
          recent ? `${recent} ${recent === 1 ? 'busca guardada' : 'buscas guardadas'}.` : 'Nada para limpar.'
        }
        actionLabel="Limpar buscas"
        confirmLabel="Sim, limpar"
        disabled={recent === 0}
        onConfirm={() => {
          data.clearRecentSearches()
          toast('Buscas recentes limpas.')
        }}
      />
      <ConfirmAction
        title="Preferências do player"
        description={
          prefsChanged
            ? `Volume ${prefs.muted ? 'mudo' : `${Math.round(prefs.volume * 100)}%`}, velocidade ${speedLabel(prefs.speed).toLowerCase()}, próximo episódio ${prefs.autoplayNext ? 'automático' : 'manual'}, modo teatro ${prefs.theatre ? 'ligado' : 'desligado'}, atalhos de uma tecla ${shortcuts.enabled ? 'ligados' : 'desligados'}.`
            : 'Tudo no padrão.'
        }
        actionLabel="Restaurar padrão"
        confirmLabel="Sim, restaurar"
        disabled={!prefsChanged}
        onConfirm={() => {
          data.clearPlayerPrefs()
          toast('Preferências do player restauradas.')
        }}
      />
      <TransferData />
      <ConfirmAction
        title="Catálogo em cache"
        description="As listas e as páginas dos títulos serão baixadas de novo quando você precisar delas."
        actionLabel="Limpar cache"
        confirmLabel="Sim, limpar"
        onConfirm={() => {
          data.clearCatalog()
          toast('Cache do catálogo limpo.')
        }}
      />
    </section>
  )
}

export default function SettingsScreen() {
  useDocumentTitle('Configurações', {
    description: 'Cor, reprodução e dados guardados neste dispositivo.',
  })
  return (
    <>
      <h1 className="page-title">
        <MeshText>Configurações</MeshText>
      </h1>
      <div className="page-pad settings">
        <div className="settings-col">
          <ColourSection />
          <MotionSection />
          <AccountSection />
        </div>
        <div className="settings-col">
          <PlaybackSection />
          <DataSection />
        </div>
      </div>
    </>
  )
}
