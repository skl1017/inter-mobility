import type { Destination, StudentStep } from '../api/client'
import { destinationLabel } from './destinationLabel'

// One step of a student's path, written as a sentence for the admin.
export function describeStep(step: StudentStep, destinations: Map<number, Destination>): string {
  const label = destinationLabel(destinations, step.destinationId)
  switch (step.event) {
    case 'held':
      return `Tour ${step.round} : propose ${label} (vœu ${step.wishRank}), retenu provisoirement`
    case 'refused':
      return `Tour ${step.round} : propose ${label} (vœu ${step.wishRank}), refusé : places occupées par des étudiants mieux classés`
    case 'displaced':
      return `Tour ${step.round} : évincé de ${label} par un étudiant mieux classé`
  }
}
