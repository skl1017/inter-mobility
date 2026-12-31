function longitudeText(longitude: number): string {
  const degrees = Math.abs(longitude)
  if (degrees === 0 || degrees === 180) return `Longitude ${degrees}°`
  return `Longitude ${degrees}° ${longitude > 0 ? 'est' : 'ouest'}`
}

type MapControlsProps = {
  longitude: number
  // 1 when the whole world is visible.
  zoomFactor: number
  canZoomIn: boolean
  canZoomOut: boolean
  onRotate: (longitude: number) => void
  onZoomIn: () => void
  onZoomOut: () => void
}

// Slider and zoom buttons under the map.
function MapControls(props: MapControlsProps) {
  const { zoomFactor, canZoomIn, canZoomOut, onRotate, onZoomIn, onZoomOut } = props
  const longitude = Math.round(props.longitude)
  return (
    <div className="world-map-controls">
      <div className="world-map-rotation">
        <label htmlFor="map-rotation">Faire tourner la carte</label>
        <input
          id="map-rotation"
          type="range"
          min={-180}
          max={180}
          value={longitude}
          aria-valuetext={longitudeText(longitude)}
          onChange={(event) => onRotate(Number(event.target.value))}
        />
      </div>
      <div className="world-map-zoom">
        <button
          className="button button-secondary"
          type="button"
          aria-label="Dézoomer"
          aria-disabled={!canZoomOut}
          onClick={onZoomOut}
        >
          −
        </button>
        <span role="status">
          Zoom ×{zoomFactor.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}
        </span>
        <button
          className="button button-secondary"
          type="button"
          aria-label="Zoomer"
          aria-disabled={!canZoomIn}
          onClick={onZoomIn}
        >
          +
        </button>
      </div>
    </div>
  )
}

export default MapControls
