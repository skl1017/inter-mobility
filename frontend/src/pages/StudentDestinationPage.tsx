import { Link, useLocation, useParams } from 'react-router-dom'
import { ApiError, getDestination, type Destination } from '../api/client'
import AddToWishes from '../components/AddToWishes'
import { useApi } from '../hooks/useApi'

// Link back to the catalogue, with the filters the student came from.
function BackLink() {
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? ''
  return (
    <p>
      <Link to={`/student/destinations${from}`}>Retour au catalogue</Link>
    </p>
  )
}

// Page of one destination, read from the address (/student/destinations/22).
// Mounted per id, so moving to another destination loads it again.
function StudentDestinationPage() {
  const { destinationId } = useParams()
  const id = Number(destinationId)
  if (!Number.isInteger(id) || id < 1) return <NotFound />
  return <DestinationDetail key={id} id={id} />
}

// The destination, or null when the API answers 404.
async function loadDestination(id: number): Promise<Destination | null> {
  try {
    return await getDestination(id)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

// Loading, error, unknown id, or the destination itself.
function DestinationDetail({ id }: { id: number }) {
  const { state, reload } = useApi(() => loadDestination(id))

  if (state.status === 'loading') {
    return <p role="status">Chargement de la destination…</p>
  }
  if (state.status === 'error') {
    return <LoadError message={state.message} onRetry={reload} />
  }
  if (state.data === null) return <NotFound />
  return <DestinationSheet destination={state.data} />
}

// Error other than 404 (network, server): offers a retry.
function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <section className="page-section">
      <BackLink />
      <div className="alert" role="alert">
        <p>{message}</p>
        <button className="button button-secondary" type="button" onClick={onRetry}>
          Réessayer
        </button>
      </div>
    </section>
  )
}

function NotFound() {
  return (
    <section className="page-section">
      <BackLink />
      <h1>Destination introuvable</h1>
      <p className="page-intro">
        Cette destination n’existe pas dans le catalogue. Revenez au catalogue pour en choisir une
        autre.
      </p>
    </section>
  )
}

// Identity, access conditions and source of a destination.
function DestinationSheet({ destination }: { destination: Destination }) {
  const { name, city, country, seats, minGpa, minEnglishScore, sourceUrl } = destination
  return (
    <section className="page-section">
      <BackLink />
      <p className="eyebrow">{country}</p>
      <h1>{name}</h1>
      <p className="page-intro">
        {city}, {country}
      </p>

      <h2 className="section-heading">Conditions d’accès</h2>
      <dl className="stats">
        <div>
          <dt>Places</dt>
          <dd>{seats}</dd>
        </div>
        <div>
          <dt>GPA minimum</dt>
          <dd>{minGpa.toLocaleString('fr-FR')} sur 4</dd>
        </div>
        <div>
          <dt>Score d’anglais minimum</dt>
          <dd>{minEnglishScore} sur 990</dd>
        </div>
      </dl>
      <p className="field-help">
        Projet pédagogique : les places et les conditions d’accès sont fictives.
      </p>

      <h2 className="section-heading">Localisation et source</h2>
      <p>Pays : {country}</p>
      <p>
        <a href={sourceUrl}>Fiche Wikidata de {name}</a>, source du nom et du pays.
      </p>
      <AddToWishes destinationId={destination.id} name={name} />
    </section>
  )
}

export default StudentDestinationPage
