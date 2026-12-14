import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { mockFetch, type MockResponse } from '../test/fetch'
import AdminStudentsPage from './AdminStudentsPage'

const tokyo = {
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

function student(id: number, wishes = [22, 99, 3, 4, 5]) {
  return {
    id,
    email: `etudiant${id}@inter-mobility.example`,
    attributes: { gpa: 3.2, english_score: 810, motivation: id % 2 === 0 },
    wishes,
  }
}

function routes(students: unknown[]): Record<string, MockResponse> {
  return {
    'GET /students': { body: students },
    'GET /destinations?limit=100': { body: { items: [tokyo], page: 1, limit: 100, total: 1 } },
  }
}

describe('AdminStudentsPage', () => {
  it('shows each student with the names of their wishes', async () => {
    mockFetch(routes([student(1)]))
    render(<AdminStudentsPage />)

    const table = await screen.findByRole('table', { name: 'Étudiants et leurs vœux' })
    expect(within(table).getByRole('cell', { name: 'etudiant1@inter-mobility.example' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: 'University of Tokyo, Japon' })).toBeInTheDocument()
    // Unknown destination id: readable text, no crash.
    expect(within(table).getByRole('cell', { name: 'Destination n°99 inconnue' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Vœu 5' })).toBeInTheDocument()
  })

  it('adds a column for every attribute key, without code change', async () => {
    mockFetch(routes([student(1), student(2)]))
    render(<AdminStudentsPage />)

    expect(await screen.findByRole('columnheader', { name: 'motivation' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'gpa' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Non' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Oui' })).toBeInTheDocument()
  })

  it('filters by email or student number', async () => {
    mockFetch(routes([student(1), student(2), student(3)]))
    render(<AdminStudentsPage />)
    await screen.findByRole('table')
    const user = userEvent.setup()

    await user.type(screen.getByRole('searchbox', { name: 'Rechercher un étudiant (email ou n°)' }), 'etudiant2@')

    expect(screen.getByRole('cell', { name: 'etudiant2@inter-mobility.example' })).toBeInTheDocument()
    expect(screen.queryByRole('cell', { name: 'etudiant1@inter-mobility.example' })).not.toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox'))
    await user.type(screen.getByRole('searchbox'), '3')

    expect(screen.getByRole('cell', { name: 'etudiant3@inter-mobility.example' })).toBeInTheDocument()
    expect(screen.queryByRole('cell', { name: 'etudiant2@inter-mobility.example' })).not.toBeInTheDocument()
  })

  it('shows an empty message when nothing matches', async () => {
    mockFetch(routes([student(1)]))
    render(<AdminStudentsPage />)
    await screen.findByRole('table')

    await userEvent.setup().type(screen.getByRole('searchbox'), 'inconnu')

    expect(screen.getByRole('status')).toHaveTextContent('Aucun étudiant ne correspond à cette recherche.')
  })

  it('pages through 50 students per page', async () => {
    const students = Array.from({ length: 51 }, (_, index) => student(index + 1))
    mockFetch(routes(students))
    render(<AdminStudentsPage />)
    await screen.findByRole('table')
    const user = userEvent.setup()

    // 50 rows plus the header row.
    expect(screen.getAllByRole('row')).toHaveLength(51)
    expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Suivant' }))

    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(screen.getByRole('cell', { name: 'etudiant51@inter-mobility.example' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled()
  })

  it('shows an error and retries on demand', async () => {
    const responses = routes([student(1)])
    responses['GET /students'] = { status: 500, body: { message: 'Le serveur a répondu avec le statut 500.' } }
    mockFetch(responses)
    render(<AdminStudentsPage />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Le serveur a répondu avec le statut 500.')

    responses['GET /students'] = { body: [student(1)] }
    await userEvent.setup().click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(await screen.findByRole('table')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
