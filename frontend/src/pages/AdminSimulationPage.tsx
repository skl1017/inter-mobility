import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ApiError,
  type AssignmentResult as AssignmentResultData,
  createExecution,
  runSimulation,
} from '../api/client'
import { AssignmentResult } from '../components/AssignmentResult'
import { useApi } from '../hooks/useApi'
import { ALGORITHMS } from '../lib/algorithms'
import { loadStudentsAndDestinations } from '../lib/loadStudentsAndDestinations'

// The configuration of the seed. Choosing one comes with #69.
const DEFAULT_CONFIGURATION_ID = 1

type RunState =
  | { status: 'idle' }
  | { status: 'running' }
  // executionId: null for a trial, which is not saved.
  | { status: 'done'; simulation: AssignmentResultData; executionId: number | null }
  | { status: 'failed'; message: string }

function AdminSimulationPage() {
  const { state: data } = useApi(loadStudentsAndDestinations)
  const [run, setRun] = useState<RunState>({ status: 'idle' })
  // Empty: the algorithm saved in the configuration.
  const [algorithm, setAlgorithm] = useState('')
  const [save, setSave] = useState(true)

  const loaded = data.status === 'success' ? data.data : null

  async function handleRun() {
    setRun({ status: 'running' })
    try {
      const chosen = algorithm || undefined
      if (save) {
        const execution = await createExecution(DEFAULT_CONFIGURATION_ID, chosen)
        setRun({ status: 'done', simulation: execution, executionId: execution.id })
      } else {
        const simulation = await runSimulation(DEFAULT_CONFIGURATION_ID, chosen)
        setRun({ status: 'done', simulation, executionId: null })
      }
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Une erreur inconnue est survenue. Réessayez.'
      setRun({ status: 'failed', message })
    }
  }

  const simulation = run.status === 'done' ? run.simulation : null

  let announcement = ''
  if (run.status === 'running') announcement = 'Calcul en cours…'
  if (simulation) {
    announcement = `Affectation terminée : ${simulation.statistics.studentCount} étudiants traités.`
  }

  return (
    <section className="page-section">
      <p className="eyebrow">Administration</p>
      <h1>Simulation</h1>
      <p className="page-intro">
        Lancez l’affectation avec la configuration par défaut. Une exécution enregistrée peut être
        consultée et rejouée depuis l’historique.
      </p>
      <p>
        <Link to="/admin/simulation/history">Voir l’historique des exécutions</Link>
      </p>

      {data.status === 'loading' && <p role="status">Chargement des données…</p>}
      {data.status === 'error' && (
        <p className="alert" role="alert">
          {data.message}
        </p>
      )}

      {loaded && (
        <>
          <div className="form-field">
            <label htmlFor="simulation-algorithm">Algorithme d’affectation</label>
            <select
              id="simulation-algorithm"
              value={algorithm}
              disabled={run.status === 'running'}
              onChange={(event) => setAlgorithm(event.target.value)}
              aria-describedby="simulation-algorithm-help"
            >
              <option value="">Celui de la configuration</option>
              {ALGORITHMS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <p className="field-help" id="simulation-algorithm-help">
              Ce choix vaut pour cette simulation : la configuration n’est pas modifiée.
            </p>
          </div>

          <div className="checkbox-field">
            <input
              id="simulation-save"
              type="checkbox"
              checked={save}
              disabled={run.status === 'running'}
              onChange={(event) => setSave(event.target.checked)}
              aria-describedby="simulation-save-help"
            />
            <label htmlFor="simulation-save">Enregistrer dans l’historique</label>
            <p className="field-help" id="simulation-save-help">
              Décochez pour un simple essai, sans rien garder.
            </p>
          </div>

          <button
            className="button"
            type="button"
            disabled={run.status === 'running'}
            onClick={handleRun}
          >
            {run.status === 'running' ? 'Calcul en cours…' : 'Lancer l’affectation'}
          </button>

          <p role="status" className="announcement">
            {announcement}
          </p>

          {run.status === 'failed' && (
            <p className="alert" role="alert">
              {run.message}
            </p>
          )}

          {simulation && (
            <>
              {run.status === 'done' && run.executionId !== null && (
                <p>
                  Exécution n°{run.executionId} enregistrée.{' '}
                  <Link to={`/admin/simulation/history/${run.executionId}`}>
                    Voir cette exécution dans l’historique
                  </Link>
                </p>
              )}
              <AssignmentResult result={simulation} people={loaded} />
            </>
          )}
        </>
      )}
    </section>
  )
}

export default AdminSimulationPage
