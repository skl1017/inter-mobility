import { describe, expect, it } from 'vitest'
import type { Destination } from '../api/client'
import { describeStep } from './describeStep'

const tokyo: Destination = {
  id: 22,
  name: 'University of Tokyo',
  city: 'Tokyo',
  country: 'Japon',
  latitude: 35.71,
  longitude: 139.76,
  seats: 13,
  minGpa: 3.6,
  minEnglishScore: 925,
  sourceUrl: 'https://www.wikidata.org/wiki/Q7842',
}
const destinations = new Map([[tokyo.id, tokyo]])

describe('describeStep', () => {
  it('says that a proposal is held provisionally', () => {
    expect(
      describeStep({ round: 1, destinationId: 22, wishRank: 1, event: 'held' }, destinations),
    ).toBe('Tour 1 : propose University of Tokyo, Japon (vœu 1), retenu provisoirement')
  })

  it('says that a proposal is refused because the seats are taken', () => {
    expect(
      describeStep({ round: 3, destinationId: 22, wishRank: 2, event: 'refused' }, destinations),
    ).toBe(
      'Tour 3 : propose University of Tokyo, Japon (vœu 2), refusé : places occupées par des étudiants mieux classés',
    )
  })

  it('says that a student has been displaced', () => {
    expect(
      describeStep({ round: 2, destinationId: 22, wishRank: null, event: 'displaced' }, destinations),
    ).toBe('Tour 2 : évincé de University of Tokyo, Japon par un étudiant mieux classé')
  })

  it('shows a readable text for an unknown destination', () => {
    expect(
      describeStep({ round: 1, destinationId: 33, wishRank: 1, event: 'held' }, destinations),
    ).toContain('Destination n°33 inconnue')
  })
})
