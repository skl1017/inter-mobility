import { useMemo, useState } from 'react'
import { ApiError, type Simulation, type StudentOutcome, runSimulation } from '../api/client'
import { Pagination } from '../components/Pagination'
import { useApi } from '../hooks/useApi'
import { ALGORITHMS } from '../lib/algorithms'
import { describeStep } from '../lib/describeStep'
import { destinationLabel } from '../lib/destinationLabel'
import { loadStudentsAndDestinations } from '../lib/loadStudentsAndDestinations'

// The configuration of the seed. Choosing one comes with #69.
const DEFAULT_CONFIGURATION_ID = 1
const PAGE_SIZE = 50

type Filter = 'all' | 'assigned' | 'eliminated' | 'unassigned'

type RunState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; simulation: Simulation }
  | { status: 'failed'; message: string }

// Readable status, always in text: colour is never the only signal.
function statusLabel(outcome: StudentOutcome): string {
  if (outcome.eliminated) return 'Éliminé par un seuil'
  if (outcome.destinationId === null) return 'Sans place'
  return `Affecté (vœu ${outcome.wishRank})`
}

function matchesFilter(outcome: StudentOutcome, filter: Filter): boolean {
  switch (filter) {
    case 'assigned':
      return outcome.destinationId !== null
    case 'eliminated':
      return outcome.eliminated
    case 'unassigned':
      return !outcome.eliminated && outcome.destinationId === null
    default:
      return true
  }
}

function AdminSimulationPage() {
  const { state: data } = useApi(loadStudentsAndDestinations)
  const [run, setRun] = useState<RunState>({ status: 'idle' })
  // Empty: the algorithm saved in the configuration.
  const [algorithm, setAlgorithm] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [page, setPage] = useState(1)

  const loaded = data.status === 'success' ? data.data : null
  const emails = useMemo(
    () => new Map((loaded?.students ?? []).map((student) => [student.id, student.email])),
    [loaded],
  )
  const destinations = useMemo(
    () => new Map((loaded?.destinations ?? []).map((destination) => [destination.id, destination])),
    [loaded],
  )

  async function handleRun() {
    setRun({ status: 'running' })
    setPage(1)
    try {
      const simulation = await runSimulation(DEFAULT_CONFIGURATION_ID, algorithm || undefined)
      setRun({ status: 'done', simulation })
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Une erreur inconnue est survenue. Réessayez.'
      setRun({ status: 'failed', message })
    }
  }

  const simulation = run.status === 'done' ? run.simulation : null
  const nameOf = (studentId: number) => emails.get(studentId) ?? `Étudiant n°${studentId}`
  const filtered = (simulation?.results ?? []).filter((outcome) => matchesFilter(outcome, filter))
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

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
        Lancez l’affectation avec la configuration par défaut. Rien n’est sauvegardé.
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
            <section aria-labelledby="result-heading">
              <h2 id="result-heading" className="section-heading">
                Résultat
              </h2>
              <p>
                Configuration « {simulation.configurationName} », algorithme {simulation.algorithm}.
              </p>

              <dl className="stats">
                <div>
                  <dt>Étudiants</dt>
                  <dd>{simulation.statistics.studentCount}</dd>
                </div>
                <div>
                  <dt>Affectés</dt>
                  <dd>{simulation.statistics.assignedCount}</dd>
                </div>
                <div>
                  <dt>Éliminés par un seuil</dt>
                  <dd>{simulation.statistics.eliminatedCount}</dd>
                </div>
                <div>
                  <dt>Sans place</dt>
                  <dd>{simulation.statistics.unassignedCount}</dd>
                </div>
                <div>
                  <dt>Paires bloquantes</dt>
                  <dd>
                    {simulation.statistics.blockingPairs === 0
                      ? '0, affectation stable'
                      : `${simulation.statistics.blockingPairs}, affectation instable`}
                  </dd>
                </div>
              </dl>

              <table className="data-table wish-table">
                <caption>Vœu obtenu</caption>
                <thead>
                  <tr>
                    <th scope="col">Vœu</th>
                    <th scope="col">Étudiants</th>
                  </tr>
                </thead>
                <tbody>
                  {simulation.statistics.wishRankCounts.map((count, index) => (
                    <tr key={index}>
                      <th scope="row">Vœu {index + 1}</th>
                      <td>{count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h3 className="section-heading">Déroulé de l’algorithme</h3>
              {simulation.rounds.length === 0 ? (
                <p>
                  Cet algorithme calcule l’affectation d’un seul bloc : il n’y a pas de déroulé par
                  tours ni de parcours par étudiant.
                </p>
              ) : (
                <>
                  <p>
                    Affectation terminée en {simulation.rounds.length}{' '}
                    {simulation.rounds.length > 1 ? 'tours' : 'tour'}.
                  </p>
                  <div className="table-wrapper" tabIndex={0}>
                    <table className="data-table">
                      <caption>Déroulé tour par tour</caption>
                      <thead>
                        <tr>
                          <th scope="col">Tour</th>
                          <th scope="col">Propositions</th>
                          <th scope="col">Retenues</th>
                          <th scope="col">Refusées</th>
                          <th scope="col">Évincés</th>
                          <th scope="col">Encore libres</th>
                        </tr>
                      </thead>
                      <tbody>
                        {simulation.rounds.map((round) => (
                          <tr key={round.round}>
                            <th scope="row">Tour {round.round}</th>
                            <td>{round.proposals}</td>
                            <td>{round.held}</td>
                            <td>{round.refused}</td>
                            <td>{round.displaced}</td>
                            <td>{round.freeAfter}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              <div className="form-field filter-field">
                <label htmlFor="status-filter">Filtrer par statut</label>
                <select
                  id="status-filter"
                  value={filter}
                  onChange={(event) => {
                    setFilter(event.target.value as Filter)
                    setPage(1)
                  }}
                >
                  <option value="all">Tous</option>
                  <option value="assigned">Affectés</option>
                  <option value="eliminated">Éliminés</option>
                  <option value="unassigned">Sans place</option>
                </select>
              </div>

              {filtered.length === 0 ? (
                <p role="status">Aucun étudiant ne correspond à ce filtre.</p>
              ) : (
                <>
                  <div className="table-wrapper" tabIndex={0}>
                    <table className="data-table">
                      <caption>Affectation de chaque étudiant</caption>
                      <thead>
                        <tr>
                          <th scope="col">Étudiant</th>
                          <th scope="col">Score</th>
                          <th scope="col">Destination obtenue</th>
                          <th scope="col">Statut</th>
                          {simulation.rounds.length > 0 && <th scope="col">Parcours</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {visible.map((outcome) => (
                          <tr key={outcome.studentId}>
                            <td>{nameOf(outcome.studentId)}</td>
                            <td>{outcome.score === null ? '—' : outcome.score.toFixed(2)}</td>
                            <td>
                              {outcome.destinationId === null
                                ? '—'
                                : destinationLabel(destinations, outcome.destinationId)}
                            </td>
                            <td>{statusLabel(outcome)}</td>
                            {simulation.rounds.length > 0 && (
                              <td>
                                {outcome.eliminated ? (
                                  'Éliminé par un seuil avant l’affectation : aucune proposition.'
                                ) : outcome.steps.length === 0 ? (
                                  'Aucun vœu : aucune proposition.'
                                ) : (
                                  <details>
                                    <summary>
                                      Parcours de {nameOf(outcome.studentId)} ({outcome.steps.length}{' '}
                                      {outcome.steps.length > 1 ? 'étapes' : 'étape'})
                                    </summary>
                                    <ol className="steps">
                                      {outcome.steps.map((step) => (
                                        <li key={step.round}>{describeStep(step, destinations)}</li>
                                      ))}
                                    </ol>
                                  </details>
                                )}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination page={currentPage} pageCount={pageCount} onChange={setPage} />
                </>
              )}
            </section>
          )}
        </>
      )}
    </section>
  )
}

export default AdminSimulationPage
