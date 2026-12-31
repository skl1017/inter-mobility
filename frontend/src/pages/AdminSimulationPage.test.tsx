import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { mockFetch, type MockResponse } from '../test/fetch'
import AdminSimulationPage from './AdminSimulationPage'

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

const students = [1, 2, 3, 4].map((id) => ({
  id,
  email: `etudiant${id}@inter-mobility.example`,
  attributes: { gpa: 3.2 },
  wishes: [22, 33, 44, 55, 66],
}))

// One student per status: wish 1, wish 2 to an unknown destination,
// eliminated by a threshold, and without a place.
const simulation = {
  configurationId: 1,
  configurationName: 'Configuration par défaut',
  algorithm: 'gale-shapley',
  statistics: {
    studentCount: 4,
    assignedCount: 2,
    eliminatedCount: 1,
    unassignedCount: 1,
    wishRankCounts: [1, 1, 0, 0, 0],
    blockingPairs: 0,
  },
  rounds: [
    { round: 1, proposals: 3, held: 1, refused: 2, displaced: 0, freeAfter: 1 },
    { round: 2, proposals: 1, held: 1, refused: 0, displaced: 0, freeAfter: 0 },
  ],
  results: [
    {
      studentId: 1,
      eliminated: false,
      score: 0.5123,
      destinationId: 22,
      wishRank: 1,
      steps: [{ round: 1, destinationId: 22, wishRank: 1, event: 'held' }],
    },
    {
      studentId: 2,
      eliminated: false,
      score: 0.4,
      destinationId: 33,
      wishRank: 2,
      steps: [
        { round: 1, destinationId: 22, wishRank: 1, event: 'refused' },
        { round: 2, destinationId: 33, wishRank: 2, event: 'held' },
      ],
    },
    { studentId: 3, eliminated: true, score: null, destinationId: null, wishRank: null, steps: [] },
    {
      studentId: 4,
      eliminated: false,
      score: 0.2,
      destinationId: null,
      wishRank: null,
      steps: [{ round: 1, destinationId: 22, wishRank: 1, event: 'refused' }],
    },
  ],
}

function routes(run: MockResponse = { body: simulation }): Record<string, MockResponse> {
  return {
    'GET /students': { body: students },
    'GET /destinations?limit=100': { body: { items: [tokyo], page: 1, limit: 100, total: 1 } },
    // Saved by default; a trial answers the same thing, without an id.
    'POST /executions': { ...run, body: { ...(run.body as object), id: 7 } },
    'POST /simulations': run,
  }
}

function renderPage() {
  render(
    <MemoryRouter>
      <AdminSimulationPage />
    </MemoryRouter>,
  )
}

// Value shown next to a label of the statistics list.
function statValue(label: string): string | null {
  return screen.getByText(label, { selector: 'dt' }).nextElementSibling?.textContent ?? null
}

async function runAssignment() {
  await screen.findByRole('button', { name: 'Lancer l’affectation' })
  await userEvent.setup().click(screen.getByRole('button', { name: 'Lancer l’affectation' }))
}

describe('AdminSimulationPage', () => {
  it('runs the default configuration when the admin clicks the button', async () => {
    const fetchMock = mockFetch(routes())
    renderPage()

    await runAssignment()

    expect(await screen.findByRole('status', { name: '' })).toHaveTextContent(
      'Affectation terminée : 4 étudiants traités.',
    )
    const [url, init] = fetchMock.mock.calls.at(-1)!
    expect(url).toBe('/api/executions')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ configurationId: 1 })
  })

  it('links to the saved execution and to the history', async () => {
    mockFetch(routes())
    renderPage()
    await runAssignment()

    expect(
      await screen.findByRole('link', { name: 'Voir cette exécution dans l’historique' }),
    ).toHaveAttribute('href', '/admin/simulation/history/7')
    expect(screen.getByRole('link', { name: 'Voir l’historique des exécutions' })).toHaveAttribute(
      'href',
      '/admin/simulation/history',
    )
  })

  it('saves nothing when the box is unchecked', async () => {
    const fetchMock = mockFetch(routes())
    renderPage()
    await userEvent
      .setup()
      .click(await screen.findByRole('checkbox', { name: 'Enregistrer dans l’historique' }))
    await runAssignment()
    await screen.findByRole('heading', { name: 'Résultat' })

    expect(fetchMock.mock.calls.at(-1)![0]).toBe('/api/simulations')
    expect(screen.queryByText(/enregistrée\./)).not.toBeInTheDocument()
  })

  it('runs the algorithm chosen for this simulation', async () => {
    const fetchMock = mockFetch(routes({ body: { ...simulation, algorithm: 'min-cost', rounds: [] } }))
    renderPage()

    const algorithm = await screen.findByRole('combobox', { name: 'Algorithme d’affectation' })
    expect(algorithm).toHaveDisplayValue('Celui de la configuration')
    await userEvent.setup().selectOptions(algorithm, 'min-cost')
    await runAssignment()

    expect(await screen.findByText(/algorithme min-cost/)).toBeInTheDocument()
    const [, init] = fetchMock.mock.calls.at(-1)!
    expect(JSON.parse(String(init?.body))).toEqual({ configurationId: 1, algorithm: 'min-cost' })
  })

  it('shows the statistics of the run', async () => {
    mockFetch(routes())
    renderPage()
    await runAssignment()
    await screen.findByRole('heading', { name: 'Résultat' })

    expect(statValue('Étudiants')).toBe('4')
    expect(statValue('Affectés')).toBe('2')
    expect(statValue('Éliminés par un seuil')).toBe('1')
    expect(statValue('Sans place')).toBe('1')
    expect(statValue('Paires bloquantes')).toBe('0, affectation stable')
    const wishTable = screen.getByRole('table', { name: 'Vœu obtenu' })
    expect(within(wishTable).getByRole('row', { name: 'Vœu 1 1' })).toBeInTheDocument()
  })

  it('shows each student with the destination and a status in text', async () => {
    mockFetch(routes())
    renderPage()
    await runAssignment()
    const table = await screen.findByRole('table', { name: 'Affectation de chaque étudiant' })

    expect(within(table).getByRole('cell', { name: 'etudiant1@inter-mobility.example' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: 'University of Tokyo, Japon' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: 'Affecté (vœu 1)' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: 'Affecté (vœu 2)' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: 'Éliminé par un seuil' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: 'Sans place' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: '0.51' })).toBeInTheDocument()
  })

  it('filters the results by status', async () => {
    mockFetch(routes())
    renderPage()
    await runAssignment()
    await screen.findByRole('table', { name: 'Affectation de chaque étudiant' })

    await userEvent.setup().selectOptions(screen.getByRole('combobox', { name: 'Filtrer par statut' }), 'eliminated')

    expect(screen.getByRole('cell', { name: 'etudiant3@inter-mobility.example' })).toBeInTheDocument()
    expect(screen.queryByRole('cell', { name: 'etudiant1@inter-mobility.example' })).not.toBeInTheDocument()
  })

  it('shows the server message when the run is refused', async () => {
    mockFetch(
      routes({
        status: 422,
        body: {
          statusCode: 422,
          message: 'Étudiant 1 : valeur manquante pour « motivation ». Générez cet attribut avant de lancer le calcul.',
        },
      }),
    )
    renderPage()
    await runAssignment()

    expect(await screen.findByRole('alert')).toHaveTextContent('valeur manquante pour « motivation »')
    expect(screen.queryByRole('heading', { name: 'Résultat' })).not.toBeInTheDocument()
  })

  it('disables the button while the calculation runs', async () => {
    const fetchMock = mockFetch(routes())
    renderPage()
    await screen.findByRole('button', { name: 'Lancer l’affectation' })
    // The next call, the simulation, never ends during this test.
    fetchMock.mockImplementationOnce(() => new Promise(() => {}))

    await userEvent.setup().click(screen.getByRole('button', { name: 'Lancer l’affectation' }))

    expect(screen.getByRole('button', { name: 'Calcul en cours…' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('Calcul en cours…')
  })

  it('shows each round of the algorithm', async () => {
    mockFetch(routes())
    renderPage()
    await runAssignment()
    await screen.findByRole('heading', { name: 'Résultat' })

    expect(screen.getByText('Affectation terminée en 2 tours.')).toBeInTheDocument()
    const rounds = screen.getByRole('table', { name: 'Déroulé tour par tour' })
    expect(within(rounds).getByRole('row', { name: 'Tour 1 3 1 2 0 1' })).toBeInTheDocument()
    expect(within(rounds).getByRole('row', { name: 'Tour 2 1 1 0 0 0' })).toBeInTheDocument()
  })

  it('explains that an algorithm without rounds has no path to show', async () => {
    mockFetch(routes({ body: { ...simulation, algorithm: 'min-cost', rounds: [] } }))
    renderPage()
    await runAssignment()
    await screen.findByRole('heading', { name: 'Résultat' })

    expect(screen.getByText(/calcule l’affectation d’un seul bloc/)).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Déroulé tour par tour' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Parcours' })).not.toBeInTheDocument()
  })

  it('shows the path of a student only on demand', async () => {
    mockFetch(routes())
    renderPage()
    await runAssignment()
    await screen.findByRole('table', { name: 'Affectation de chaque étudiant' })
    const step = 'Tour 2 : propose Destination n°33 inconnue (vœu 2), retenu provisoirement'

    expect(screen.getByText(step)).not.toBeVisible()

    await userEvent.setup().click(
      screen.getByText('Parcours de etudiant2@inter-mobility.example (2 étapes)'),
    )

    expect(screen.getByText(step)).toBeVisible()
  })

  it('explains that an eliminated student made no proposal', async () => {
    mockFetch(routes())
    renderPage()
    await runAssignment()

    expect(
      await screen.findByText('Éliminé par un seuil avant l’affectation : aucune proposition.'),
    ).toBeInTheDocument()
  })
})
