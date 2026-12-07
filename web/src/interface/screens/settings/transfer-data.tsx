import { useEffect, useRef, useState } from 'react'
import { ImportProblem } from '../../../controllers/device-data'
import { Button } from '../../components/ui/button'
import { useToast } from '../../components/ui/toast'
import { type ImportPlan, useDeviceData } from '../../hooks/device-data'
import { useTheme } from '../../theme'

const PROBLEMS: Record<ImportProblem, string> = {
  [ImportProblem.Unreadable]:
    'Não foi possível ler este arquivo. Escolha um arquivo .json exportado pelo Nagare.',
  [ImportProblem.Foreign]: 'Este arquivo não parece ter sido exportado pelo Nagare.',
  [ImportProblem.Newer]: 'Este arquivo vem de uma versão mais nova do Nagare e não pode ser lido aqui.',
  [ImportProblem.Empty]: 'O arquivo não tem nenhum dado do Nagare.',
  [ImportProblem.TooBig]: 'O arquivo é grande demais para ser importado.',
}

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`

export function TransferData() {
  const toast = useToast()
  const data = useDeviceData()
  const { setPrimary, resetPrimary, setPaused } = useTheme()
  const picker = useRef<HTMLInputElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const pickButton = useRef<HTMLButtonElement>(null)
  const planned = useRef(false)
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    if (plan) cancel.current?.focus()
    else if (planned.current) pickButton.current?.focus()
    planned.current = plan !== null
  }, [plan])

  const choose = async (file: File | undefined) => {
    if (!file) return
    setProblem(null)
    setPlan(null)
    const result = data.planImport(await file.text())
    if (result.ok) setPlan(result.value)
    else setProblem(PROBLEMS[result.error])
  }

  const replace = () => {
    if (!plan) return
    const { snapshot } = plan
    data.applyImport(snapshot)
    if (snapshot.primaryColor) setPrimary(snapshot.primaryColor)
    else resetPrimary()
    setPaused(snapshot.meshPaused)
    setPlan(null)
    toast('Dados importados.')
  }

  const summary = plan?.summary
  return (
    <>
      <div className="data-row">
        <div className="data-text">
          <h3>Exportar dados</h3>
          <p>
            Baixa um arquivo com o histórico, o progresso, os favoritos, as preferências do player e a cor.
            Ele não leva sessão nem senha.
          </p>
        </div>
        <Button small onClick={() => toast(`Arquivo ${data.exportFile()} baixado.`)}>
          Baixar arquivo
        </Button>
      </div>
      <div className="data-row">
        <div className="data-text">
          <h3>Importar dados</h3>
          <p>Lê um arquivo exportado pelo Nagare e troca os dados deste aparelho por ele.</p>
        </div>
        <input
          ref={picker}
          type="file"
          accept="application/json,.json"
          className="sr"
          tabIndex={-1}
          aria-label="Arquivo de dados do Nagare"
          onChange={(event) => {
            void choose(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <Button ref={pickButton} small onClick={() => picker.current?.click()}>
          Escolher arquivo
        </Button>
      </div>
      {problem && (
        <p className="error transfer-note" role="alert">
          {problem}
        </p>
      )}
      {summary && (
        <div
          className="transfer-plan"
          role="group"
          aria-label="Confirmar importação"
          onKeyDown={(event) => event.key === 'Escape' && setPlan(null)}
        >
          <p>
            <b>Isto vai substituir o que está neste aparelho:</b>
          </p>
          <ul>
            <li>
              Histórico: {count(summary.history.now, 'item', 'itens')} agora,{' '}
              {count(summary.history.next, 'item', 'itens')} depois.
            </li>
            <li>
              Favoritos: {count(summary.favourites.now, 'título', 'títulos')} agora,{' '}
              {count(summary.favourites.next, 'título', 'títulos')} depois.
            </li>
            <li>Preferências do player: {summary.preferences ? 'as do arquivo' : 'voltam ao padrão'}.</li>
            <li>Cor principal e movimento: {summary.colour ? 'a cor do arquivo' : 'a cor padrão'}.</li>
            <li>Atalhos de uma tecla: {summary.shortcuts ? 'ligados' : 'desligados'}.</li>
          </ul>
          <div className="actions">
            <Button ref={cancel} small onClick={() => setPlan(null)}>
              Cancelar
            </Button>
            <Button small variant="danger" onClick={replace}>
              Substituir tudo
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
