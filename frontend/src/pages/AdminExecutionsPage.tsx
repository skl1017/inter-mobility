import { Link } from 'react-router-dom'
import { type ExecutionSummary, getExecutions } from '../api/client'
import { useApi } from '../hooks/useApi'
import { formatDateTime } from '../lib/formatDate'

// History of the saved runs, most recent first.
function AdminExecutionsPage() {
  const { state, reload } = useApi(getExecutions)

  return (
    <section className="page-section">
      <p>
        <Link to="/admin/simulation">Retour à la simulation</Link>
      </p>
      <p className="eyebrow">Administration</p>
      <h1>Historique des exécutions</h1>
      <p className="page-intro">
        Chaque exécution garde une copie de ses règles et de ses données : ouvrez-la pour revoir son
        résultat ou la rejouer.
      </p>

      {state.status === 'loading' && <p role="status">Chargement de l’historique…</p>}
      {state.status === 'error' && (
        <div className="alert" role="alert">
          <p>{state.message}</p>
          <button className="button button-secondary" type="button" onClick={reload}>
            Réessayer
          </button>
        </div>
      )}
      {state.status === 'success' &&
        (state.data.length === 0 ? (
          <p>
            Aucune exécution enregistrée. Lancez une affectation depuis la page Simulation, avec la
            case « Enregistrer dans l’historique » cochée.
          </p>
        ) : (
          <ExecutionsTable executions={state.data} />
        ))}
    </section>
  )
}

function ExecutionsTable({ executions }: { executions: ExecutionSummary[] }) {
  return (
    <div className="table-wrapper" tabIndex={0}>
      <table className="data-table">
        <caption>Exécutions enregistrées, de la plus récente à la plus ancienne</caption>
        <thead>
          <tr>
            <th scope="col">Exécution</th>
            <th scope="col">Date</th>
            <th scope="col">Configuration</th>
            <th scope="col">Algorithme</th>
            <th scope="col">Affectés</th>
            <th scope="col">Vœu 1 obtenu</th>
            <th scope="col">Paires bloquantes</th>
          </tr>
        </thead>
        <tbody>
          {executions.map(({ id, createdAt, configurationName, algorithm, statistics }) => (
            <tr key={id}>
              <th scope="row">
                <Link to={`/admin/simulation/history/${id}`}>Exécution n°{id}</Link>
              </th>
              <td>{formatDateTime(createdAt)}</td>
              <td>{configurationName}</td>
              <td>{algorithm}</td>
              <td>
                {statistics.assignedCount} sur {statistics.studentCount}
              </td>
              <td>{statistics.wishRankCounts[0]}</td>
              <td>{statistics.blockingPairs}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default AdminExecutionsPage
