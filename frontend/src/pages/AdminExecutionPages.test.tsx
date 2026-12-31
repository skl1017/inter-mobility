import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { mockFetch, type MockResponse } from '../test/fetch'
import AdminExecutionPage from './AdminExecutionPage'
import AdminExecutionsPage from './AdminExecutionsPage'

const summary = {
  id: 7,
  configurationId: 1,
  configurationName: 'Configuration 2027',
  algorithm: 'gale-shapley',
  // No time zone: read as local time, so the test passes everywhere.
  createdAt: '2026-12-31T10:15:00',
  statistics: {
    studentCount: 1,
    assignedCount: 1,
    eliminatedCount: 0,
    unassignedCount: 0,
    wishRankCounts: [1, 0, 0, 0, 0],
    blockingPairs: 0,
  },
}

const execution = {
  ...summary,
  parameters: {
    name: 'Configuration 2027',
    algorithm: 'gale-shapley',
    criteria: [
      { attribute: 'gpa', weight: 0.5, divisor: 4 },
      {
        attribute: 'absences',
        weight: -0.1,
        divisor: 20,
        threshold: { type: 'maximum', value: 10 },
      },
    ],
    tieBreakOrder: ['absences', 'gpa'],
  },
  rounds: [{ round: 1, proposals: 1, held: 1, refused: 0, displaced: 0, freeAfter: 0 }],
  results: [
    {
      studentId: 1,
      eliminated: false,
      score: 0.5,
      destinationId: 22,
      wishRank: 1,
      steps: [{ round: 1, destinationId: 22, wishRank: 1, event: 'held' }],
    },
  ],
}

const detailRoutes: Record<string, MockResponse> = {
  'GET /executions/7': { body: execution },
  'GET /attributes': { body: [{ key: 'gpa', name: 'Moyenne (GPA)', type: 'number', generation: {} }] },
  'GET /students': {
    body: [{ id: 1, email: 'etudiant1@example.org', attributes: {}, wishes: [22] }],
  },
  'GET /destinations?limit=100': {
    body: { items: [{ id: 22, name: 'University of Tokyo', country: 'Japon' }] },
  },
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/simulation/history" element={<AdminExecutionsPage />} />
        <Route path="/admin/simulation/history/:executionId" element={<AdminExecutionPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('AdminExecutionsPage', () => {
  it('lists the saved executions and opens one', async () => {
    mockFetch({ 'GET /executions': { body: [summary] }, ...detailRoutes })
    renderAt('/admin/simulation/history')

    const table = await screen.findByRole('table', { name: /Exécutions enregistrées/ })
    const cells = within(table)
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
    expect(cells).toEqual([
      '31/12/2026 10:15',
      'Configuration 2027',
      'gale-shapley',
      '1 sur 1',
      '1',
      '0',
    ])

    await userEvent.setup().click(within(table).getByRole('link', { name: 'Exécution n°7' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Exécution n°7' })).toBeInTheDocument()
  })

  it('explains how to fill an empty history', async () => {
    mockFetch({ 'GET /executions': { body: [] } })
    renderAt('/admin/simulation/history')

    expect(await screen.findByText(/Aucune exécution enregistrée/)).toBeInTheDocument()
  })

  it('shows an error and loads again on demand', async () => {
    const routes: Record<string, MockResponse> = {
      'GET /executions': { status: 500, body: { message: 'Erreur du serveur.' } },
    }
    mockFetch(routes)
    renderAt('/admin/simulation/history')
    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur du serveur.')

    routes['GET /executions'] = { body: [summary] }
    await userEvent.setup().click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('link', { name: 'Exécution n°7' })).toBeInTheDocument()
  })
})

describe('AdminExecutionPage', () => {
  const replay = async (response: MockResponse) => {
    mockFetch({ ...detailRoutes, 'POST /executions/7/replay': response })
    renderAt('/admin/simulation/history/7')
    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Rejouer à l’identique' }))
  }

  it('shows the rules as they were, and the result of each student', async () => {
    mockFetch(detailRoutes)
    renderAt('/admin/simulation/history/7')

    const rules = await screen.findByRole('table', { name: 'Critères au moment du lancement' })
    expect(within(rules).getByRole('row', { name: 'Moyenne (GPA) 0,5 4 Aucun' })).toBeInTheDocument()
    // Unknown attribute name: its key is shown.
    expect(within(rules).getByRole('row', { name: 'absences -0,1 20 Maximum 10' })).toBeInTheDocument()
    expect(screen.getByText('Ordre de départage : absences, Moyenne (GPA).')).toBeInTheDocument()

    const results = screen.getByRole('table', { name: 'Affectation de chaque étudiant' })
    expect(within(results).getByRole('cell', { name: 'etudiant1@example.org' })).toBeInTheDocument()
    expect(within(results).getByRole('cell', { name: 'Affecté (vœu 1)' })).toBeInTheDocument()
  })

  it('announces an identical replay', async () => {
    await replay({ body: { executionId: 7, identical: true, differences: 0 } })
    expect(await screen.findByText(/^Rejeu identique/)).toHaveAttribute('role', 'status')
  })

  it('announces how many students differ', async () => {
    await replay({ body: { executionId: 7, identical: false, differences: 2 } })
    expect(
      await screen.findByText('Rejeu différent : 2 étudiants ont un autre résultat.'),
    ).toBeInTheDocument()
  })

  it('shows the message of a failed replay', async () => {
    await replay({ status: 500, body: { message: 'Erreur du serveur.' } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur du serveur.')
  })

  it('explains an unknown execution', async () => {
    mockFetch({ ...detailRoutes, 'GET /executions/7': { status: 404, body: { message: 'Non' } } })
    renderAt('/admin/simulation/history/7')
    expect(await screen.findByRole('heading', { name: 'Exécution introuvable' })).toBeInTheDocument()
  })
})
