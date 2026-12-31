import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ApiError,
  type AttributeDefinition,
  type ConfigurationBody,
  type Execution,
  getAttributes,
  getExecution,
  replayExecution,
  type ReplayResult,
} from '../api/client'
import { AssignmentResult } from '../components/AssignmentResult'
import { useApi } from '../hooks/useApi'
import { formatDateTime } from '../lib/formatDate'
import {
  loadStudentsAndDestinations,
  type StudentsAndDestinations,
} from '../lib/loadStudentsAndDestinations'

type ExecutionData = {
  execution: Execution
  attributes: AttributeDefinition[]
  people: StudentsAndDestinations
}

// Page of one saved run, read from the address (/admin/simulation/history/7).
function AdminExecutionPage() {
  const { executionId } = useParams()
  const id = Number(executionId)
  if (!Number.isInteger(id) || id < 1) return <NotFound />
  return <ExecutionDetail key={id} id={id} />
}

// The run and what is needed to show names, or null when the API answers 404.
async function loadExecution(id: number): Promise<ExecutionData | null> {
  try {
    const [execution, attributes, people] = await Promise.all([
      getExecution(id),
      getAttributes(),
      loadStudentsAndDestinations(),
    ])
    return { execution, attributes, people }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

function BackLink() {
  return (
    <p>
      <Link to="/admin/simulation/history">Retour à l’historique</Link>
    </p>
  )
}

function NotFound() {
  return (
    <section className="page-section">
      <BackLink />
      <h1>Exécution introuvable</h1>
      <p className="page-intro">
        Cette exécution n’existe pas. Revenez à l’historique pour en choisir une autre.
      </p>
    </section>
  )
}

function ExecutionDetail({ id }: { id: number }) {
  const { state, reload } = useApi(() => loadExecution(id))

  if (state.status === 'loading') return <p role="status">Chargement de l’exécution…</p>
  if (state.status === 'error') {
    return (
      <section className="page-section">
        <BackLink />
        <div className="alert" role="alert">
          <p>{state.message}</p>
          <button className="button button-secondary" type="button" onClick={reload}>
            Réessayer
          </button>
        </div>
      </section>
    )
  }
  if (state.data === null) return <NotFound />

  const { execution, attributes, people } = state.data
  return (
    <section className="page-section">
      <BackLink />
      <p className="eyebrow">Administration</p>
      <h1>Exécution n°{execution.id}</h1>
      <p className="page-intro">Lancée le {formatDateTime(execution.createdAt)}.</p>

      <Replay id={execution.id} />
      <Parameters parameters={execution.parameters} attributes={attributes} />
      <AssignmentResult result={execution} people={people} />
    </section>
  )
}

type ReplayState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; result: ReplayResult }
  | { status: 'failed'; message: string }

function replayMessage({ identical, differences }: ReplayResult): string {
  if (identical) return 'Rejeu identique : le calcul redonne exactement le même résultat.'
  if (differences === 0) {
    return 'Rejeu différent : les résultats des étudiants sont les mêmes, mais pas les statistiques ou le déroulé.'
  }
  return `Rejeu différent : ${differences} ${differences > 1 ? 'étudiants ont' : 'étudiant a'} un autre résultat.`
}

// Computes the run again from its saved copy.
function Replay({ id }: { id: number }) {
  const [replay, setReplay] = useState<ReplayState>({ status: 'idle' })
  const running = replay.status === 'running'

  async function handleReplay() {
    setReplay({ status: 'running' })
    try {
      setReplay({ status: 'done', result: await replayExecution(id) })
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Une erreur inconnue est survenue. Réessayez.'
      setReplay({ status: 'failed', message })
    }
  }

  let announcement = ''
  if (running) announcement = 'Rejeu en cours…'
  if (replay.status === 'done') announcement = replayMessage(replay.result)

  return (
    <section aria-labelledby="replay-heading">
      <h2 id="replay-heading" className="section-heading">
        Rejouer
      </h2>
      <p>
        Refait le calcul sur les règles et les données copiées au lancement, même si elles ont
        changé depuis. Rien n’est modifié.
      </p>
      <button className="button" type="button" disabled={running} onClick={handleReplay}>
        {running ? 'Rejeu en cours…' : 'Rejouer à l’identique'}
      </button>
      <p role="status" className="announcement">
        {announcement}
      </p>
      {replay.status === 'failed' && (
        <p className="alert" role="alert">
          {replay.message}
        </p>
      )}
    </section>
  )
}

type ParametersProps = { parameters: ConfigurationBody; attributes: AttributeDefinition[] }

// Rules used by the run, as they were when it was launched.
function Parameters({ parameters, attributes }: ParametersProps) {
  const names = new Map(attributes.map(({ key, name }) => [key, name]))
  const nameOf = (key: string) => names.get(key) ?? key

  return (
    <section aria-labelledby="parameters-heading">
      <h2 id="parameters-heading" className="section-heading">
        Règles utilisées
      </h2>
      <div className="table-wrapper" tabIndex={0}>
        <table className="data-table">
          <caption>Critères au moment du lancement</caption>
          <thead>
            <tr>
              <th scope="col">Critère</th>
              <th scope="col">Poids</th>
              <th scope="col">Diviseur</th>
              <th scope="col">Seuil</th>
            </tr>
          </thead>
          <tbody>
            {parameters.criteria.map(({ attribute, weight, divisor, threshold }) => (
              <tr key={attribute}>
                <th scope="row">{nameOf(attribute)}</th>
                <td>{weight.toLocaleString('fr-FR')}</td>
                <td>{divisor.toLocaleString('fr-FR')}</td>
                <td>
                  {threshold
                    ? `${threshold.type === 'minimum' ? 'Minimum' : 'Maximum'} ${threshold.value.toLocaleString('fr-FR')}`
                    : 'Aucun'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Ordre de départage : {parameters.tieBreakOrder.map(nameOf).join(', ')}.</p>
    </section>
  )
}

export default AdminExecutionPage
