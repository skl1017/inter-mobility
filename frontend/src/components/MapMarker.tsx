import { Link } from 'react-router-dom'
import type { Cluster } from '../lib/clusterDestinations'

type MapMarkerProps = { cluster: Cluster; onOpen: (cluster: Cluster) => void }

// A destination links to its page; a group shows its size and zooms in.
function MapMarker({ cluster, onOpen }: MapMarkerProps) {
  const { destinations } = cluster
  if (destinations.length > 1) {
    const label = `${destinations.length} destinations, zoomer`
    return (
      <button
        className="map-marker map-cluster"
        type="button"
        aria-label={label}
        onClick={() => onOpen(cluster)}
      >
        {destinations.length}
        <span className="map-tooltip">{label}</span>
      </button>
    )
  }
  const [{ id, name, city, country }] = destinations
  return (
    <Link className="map-marker map-point" to={`/student/destinations/${id}`}>
      <span className="map-tooltip">
        {name}, {city}, {country}
      </span>
    </Link>
  )
}

export default MapMarker
