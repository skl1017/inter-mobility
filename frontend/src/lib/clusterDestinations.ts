import L from 'leaflet'
import type { Destination } from '../api/client'
import { wrapLongitude } from './wrapLongitude'

// Two markers closer than this, in pixels, become one.
export const MARKER_SPACING = 40

export type Cluster = {
  destinations: Destination[]
  // [longitude, latitude] of the middle of the group.
  center: [number, number]
}

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

function toCluster(destinations: Destination[]): Cluster {
  // Longitudes are averaged around the first one, so that a group on both
  // sides of the 180° meridian is not placed on the other side of the world.
  const origin = destinations[0].longitude
  const offsets = destinations.map(({ longitude }) => wrapLongitude(longitude - origin))
  return {
    destinations,
    center: [
      wrapLongitude(origin + average(offsets)),
      average(destinations.map(({ latitude }) => latitude)),
    ],
  }
}

// Distance in metres between the middles of two groups.
function distanceBetween(a: Cluster, b: Cluster): number {
  return L.latLng(a.center[1], a.center[0]).distanceTo([b.center[1], b.center[0]])
}

// Merges the two closest groups until all are at least `minDistance` metres
// apart. Distances do not depend on the centre of the map, so moving it never
// changes the groups: only the zoom does.
export function clusterDestinations(destinations: Destination[], minDistance: number): Cluster[] {
  const clusters = destinations.map((destination) => toCluster([destination]))
  for (;;) {
    let closest = { distance: minDistance, first: -1, second: -1 }
    for (let first = 0; first < clusters.length; first++) {
      for (let second = first + 1; second < clusters.length; second++) {
        const distance = distanceBetween(clusters[first], clusters[second])
        if (distance < closest.distance) closest = { distance, first, second }
      }
    }
    if (closest.first === -1) return clusters
    const [removed] = clusters.splice(closest.second, 1)
    clusters[closest.first] = toCluster([
      ...clusters[closest.first].destinations,
      ...removed.destinations,
    ])
  }
}
