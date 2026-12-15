import type { Destination } from '../api/client'

// « University of Tokyo, Japon », or a readable text when the id is unknown.
export function destinationLabel(destinations: Map<number, Destination>, id: number): string {
  const destination = destinations.get(id)
  return destination ? `${destination.name}, ${destination.country}` : `Destination n°${id} inconnue`
}
