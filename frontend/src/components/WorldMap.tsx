import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import type { Destination } from '../api/client'
import { clusterDestinations, MARKER_SPACING, type Cluster } from '../lib/clusterDestinations'
import { wrapLongitude } from '../lib/wrapLongitude'
import MapControls from './MapControls'
import MapMarker from './MapMarker'

const TILES_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright">contributeurs OpenStreetMap</a>'

const MAX_ZOOM = 10
// The projection stretches to infinity at the poles.
const BOUNDS = L.latLngBounds([-85, -Infinity], [85, Infinity])
// In metres, with the radius of the Earth used by Leaflet.
const EQUATOR_LENGTH = 2 * Math.PI * 6_371_000
const mercator = L.CRS.EPSG3857

// What the map shows. Leaflet owns it; this copy places the markers.
type View = { longitude: number; latitude: number; zoom: number; width: number; height: number }

// Zoom at which the world is exactly as wide as the map (256 px at zoom 0).
const worldZoom = (width: number) => Math.log2(width / 256)

// Leaflet draws the tiles and handles dragging and the wheel. The markers are
// React links and buttons placed above it, so they work with the keyboard.
function WorldMap({ destinations }: { destinations: Destination[] }) {
  const [view, setView] = useState<View>({
    longitude: 10,
    latitude: 20,
    zoom: worldZoom(800),
    width: 800,
    height: 560,
  })
  const containerRef = useRef<HTMLDivElement>(null)
  const markersRef = useRef<HTMLUListElement>(null)
  const mapRef = useRef<L.Map | null>(null)

  useEffect(() => {
    const container = containerRef.current!

    const map = L.map(container, {
      center: [20, 10],
      zoom: worldZoom(container.clientWidth),
      minZoom: worldZoom(container.clientWidth),
      maxZoom: MAX_ZOOM,
      maxBounds: BOUNDS,
      maxBoundsViscosity: 1,
      zoomSnap: 0,
      zoomControl: false,
    })
    L.tileLayer(TILES_URL, { attribution: ATTRIBUTION }).addTo(map)

    function syncView() {
      const { lng, lat } = map.getCenter()
      setView({
        longitude: lng,
        latitude: lat,
        zoom: map.getZoom(),
        width: container.clientWidth,
        height: container.clientHeight,
      })
    }
    map.on('move zoomend', syncView)
    // Leaflet stretches the old tiles while the new ones load. Send the markers
    // to their final place right away: CSS moves them along with the tiles.
    map.on('zoomanim', ({ center, zoom }) =>
      setView((current) => ({
        ...current,
        longitude: center.lng,
        latitude: center.lat,
        zoom,
      })),
    )
    map.on('resize', () => {
      // A map showing the whole world still does after the resize.
      const wholeWorld = map.getZoom() - map.getMinZoom() < 0.001
      const minZoom = worldZoom(container.clientWidth)
      map.setMinZoom(minZoom)
      if (wholeWorld) map.setZoom(minZoom, { animate: false })
      syncView()
    })
    syncView()

    // Pressing a marker must not start dragging the map.
    L.DomEvent.on(markersRef.current!, 'mousedown touchstart dblclick', L.DomEvent.stopPropagation)
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  const { longitude, latitude, zoom, width, height } = view
  const minZoom = worldZoom(width)
  const center = mercator.latLngToPoint(L.latLng(latitude, longitude), zoom)

  // Pixels per metre at the equator, where the projection stretches the least:
  // elsewhere two markers are further apart, never closer.
  const scale = mercator.scale(zoom) / EQUATOR_LENGTH
  const markers = clusterDestinations(destinations, MARKER_SPACING / scale).flatMap((cluster) => {
    // The world repeats sideways: use the copy closest to the centre.
    const [lng, lat] = cluster.center
    const nearest = longitude + wrapLongitude(lng - longitude)
    const point = mercator.latLngToPoint(L.latLng(lat, nearest), zoom)
    const x = point.x - center.x + width / 2
    const y = point.y - center.y + height / 2
    return x >= 0 && x <= width && y >= 0 && y <= height ? [{ cluster, x, y }] : []
  })

  // Zooms until the group fills the map.
  function openCluster({ center: [lng, lat], destinations: members }: Cluster) {
    const map = mapRef.current!
    const points = members.map((member) =>
      L.latLng(member.latitude, lng + wrapLongitude(member.longitude - lng)),
    )
    const fitted = map.getBoundsZoom(L.latLngBounds(points), false, L.point(80, 80))
    map.setView([lat, lng], Math.min(MAX_ZOOM, Math.max(fitted, zoom + 0.5)))
    // The button disappears with its group: keep the keyboard focus on the map.
    containerRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className="world-map">
      <div
        ref={containerRef}
        className="world-map-view"
        role="group"
        aria-label="Carte du monde"
      >
        <ul ref={markersRef}>
          {markers.map(({ cluster, x, y }) => (
            <li key={cluster.destinations[0].id} style={{ left: x, top: y }}>
              <MapMarker cluster={cluster} onOpen={openCluster} />
            </li>
          ))}
        </ul>
      </div>
      <MapControls
        longitude={wrapLongitude(longitude)}
        zoomFactor={2 ** (zoom - minZoom)}
        canZoomIn={zoom < MAX_ZOOM}
        // Going back and forth leaves a tiny rounding error on the zoom.
        canZoomOut={zoom - minZoom > 0.001}
        onRotate={(next) => mapRef.current?.setView([latitude, next], zoom, { animate: false })}
        onZoomIn={() => mapRef.current?.zoomIn(1)}
        onZoomOut={() => mapRef.current?.zoomOut(1)}
      />
    </div>
  )
}

export default WorldMap
