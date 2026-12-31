import { getDestinations } from '../api/client'
import WorldMap from '../components/WorldMap'
import { useApi } from '../hooks/useApi'

// Page « Carte »: every destination of the catalogue on a world map.
function StudentMapPage() {
  const { state, reload } = useApi(getDestinations)

  return (
    <section className="page-section">
      <p className="eyebrow">Étape 01</p>
      <h1>Carte des destinations</h1>
      {state.status === 'loading' && <p role="status">Chargement de la carte…</p>}
      {state.status === 'error' && (
        <div className="alert" role="alert">
          <p>{state.message}</p>
          <button className="button button-secondary" type="button" onClick={reload}>
            Réessayer
          </button>
        </div>
      )}
      {state.status === 'success' && <WorldMap destinations={state.data} />}
    </section>
  )
}

export default StudentMapPage
