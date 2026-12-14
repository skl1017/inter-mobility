import { type Destination, getDestinations, getStudents, type StudentSummary } from '../api/client'

export type StudentsAndDestinations = {
  students: StudentSummary[]
  destinations: Destination[]
}

// Both lists the admin pages need to show names instead of ids.
export function loadStudentsAndDestinations(): Promise<StudentsAndDestinations> {
  return Promise.all([getStudents(), getDestinations()]).then(([students, destinations]) => ({
    students,
    destinations,
  }))
}
