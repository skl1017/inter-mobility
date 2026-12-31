import { useMemo, useState } from 'react'
import type { AssignmentResult as Result, StudentOutcome } from '../api/client'
import { describeStep } from '../lib/describeStep'
import { destinationLabel } from '../lib/destinationLabel'
import type { StudentsAndDestinations } from '../lib/loadStudentsAndDestinations'
import { Pagination } from './Pagination'

const PAGE_SIZE = 50

type Filter = 'all' | 'assigned' | 'eliminated' | 'unassigned'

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

type AssignmentResultProps = {
  result: Result
  // To show names instead of ids.
  people: StudentsAndDestinations
}

// Result of an assignment, just computed or read from the history:
// statistics, rounds and one line per student.
export function AssignmentResult({ result, people }: AssignmentResultProps) {
  const [filter, setFilter] = useState<Filter>('all')
  const [page, setPage] = useState(1)
  const emails = useMemo(
    () => new Map(people.students.map((student) => [student.id, student.email])),
    [people],
  )
  const destinations = useMemo(
    () => new Map(people.destinations.map((destination) => [destination.id, destination])),
    [people],
  )

  const nameOf = (studentId: number) => emails.get(studentId) ?? `Étudiant n°${studentId}`
  const filtered = result.results.filter((outcome) => matchesFilter(outcome, filter))
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  return (
    <section aria-labelledby="result-heading">
      <h2 id="result-heading" className="section-heading">
        Résultat
      </h2>
      <p>
        Configuration « {result.configurationName} », algorithme {result.algorithm}.
      </p>

      <dl className="stats">
        <div>
          <dt>Étudiants</dt>
          <dd>{result.statistics.studentCount}</dd>
        </div>
        <div>
          <dt>Affectés</dt>
          <dd>{result.statistics.assignedCount}</dd>
        </div>
        <div>
          <dt>Éliminés par un seuil</dt>
          <dd>{result.statistics.eliminatedCount}</dd>
        </div>
        <div>
          <dt>Sans place</dt>
          <dd>{result.statistics.unassignedCount}</dd>
        </div>
        <div>
          <dt>Paires bloquantes</dt>
          <dd>
            {result.statistics.blockingPairs === 0
              ? '0, affectation stable'
              : `${result.statistics.blockingPairs}, affectation instable`}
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
          {result.statistics.wishRankCounts.map((count, index) => (
            <tr key={index}>
              <th scope="row">Vœu {index + 1}</th>
              <td>{count}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 className="section-heading">Déroulé de l’algorithme</h3>
      {result.rounds.length === 0 ? (
        <p>
          Cet algorithme calcule l’affectation d’un seul bloc : il n’y a pas de déroulé par
          tours ni de parcours par étudiant.
        </p>
      ) : (
        <>
          <p>
            Affectation terminée en {result.rounds.length}{' '}
            {result.rounds.length > 1 ? 'tours' : 'tour'}.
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
                {result.rounds.map((round) => (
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
                  {result.rounds.length > 0 && <th scope="col">Parcours</th>}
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
                    {result.rounds.length > 0 && (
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
  )
}
