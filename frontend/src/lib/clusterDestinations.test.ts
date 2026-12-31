import { describe, expect, it } from 'vitest'
import type { Destination } from '../api/client'
import { clusterDestinations } from './clusterDestinations'

function destination(id: number, longitude: number, latitude: number): Destination {
  return {
    id,
    name: `Université ${id}`,
    city: 'Ville',
    country: 'Pays',
    latitude,
    longitude,
    seats: 5,
    minGpa: 3,
    minEnglishScore: 800,
    sourceUrl: 'https://example.org',
  }
}

const leuven = destination(1, 4.7, 50.9)
const delft = destination(2, 4.4, 52)
const tokyo = destination(3, 139.8, 35.7)

const groups = (destinations: Destination[], kilometres: number) =>
  clusterDestinations(destinations, kilometres * 1000).map((cluster) =>
    cluster.destinations.map(({ id }) => id),
  )

describe('clusterDestinations', () => {
  it('gathers close destinations and leaves far ones alone', () => {
    expect(groups([leuven, delft, tokyo], 800)).toEqual([[1, 2], [3]])
  })

  it('separates them when the distance required gets smaller', () => {
    expect(groups([leuven, delft, tokyo], 50)).toEqual([[1], [2], [3]])
  })

  it('places the group in the middle of its destinations', () => {
    const [cluster] = clusterDestinations([leuven, delft], 800_000)
    expect(cluster.center[0]).toBeCloseTo(4.55, 1)
    expect(cluster.center[1]).toBeCloseTo(51.45, 1)
  })

  it('gathers destinations on both sides of the 180° meridian', () => {
    expect(groups([destination(1, 179, 0), destination(2, -179, 0)], 500)).toEqual([[1, 2]])
  })

  it('returns nothing for an empty catalogue', () => {
    expect(clusterDestinations([], 1)).toEqual([])
  })
})
