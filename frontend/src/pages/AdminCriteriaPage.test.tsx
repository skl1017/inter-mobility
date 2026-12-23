import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockFetch, type MockResponse } from '../test/fetch'
import AdminCriteriaPage from './AdminCriteriaPage'

const attributes = [
  {
    key: 'english_score',
    name: 'Score d’anglais',
    type: 'integer',
    generation: { min: 0, max: 990 },
  },
  {
    key: 'gpa',
    name: 'Moyenne générale (GPA)',
    type: 'number',
    generation: { min: 0, max: 4 },
  },
  {
    key: 'absences',
    name: 'Absences',
    type: 'integer',
    generation: { min: 0, max: 20 },
  },
]

const configuration = {
  id: 1,
  name: 'Configuration par défaut',
  algorithm: 'gale-shapley',
  criteria: [
    { attribute: 'gpa', weight: 0.5, divisor: 4 },
    {
      attribute: 'english_score',
      weight: 0.3,
      divisor: 990,
      threshold: { type: 'minimum', value: 600 },
    },
  ],
  tieBreakOrder: ['english_score', 'gpa'],
}

function renderPage(routes: Record<string, MockResponse> = {}) {
  const fetchMock = mockFetch({
    'GET /configurations': { body: [configuration] },
    'GET /attributes': { body: attributes },
    ...routes,
  })
  render(
    <MemoryRouter>
      <AdminCriteriaPage />
    </MemoryRouter>,
  )
  return fetchMock
}

// Body sent by the saves, in order.
function sentBodies(fetchMock: ReturnType<typeof mockFetch>) {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'PUT')
    .map(([, init]) => JSON.parse(String(init?.body)))
}

async function criteriaTable() {
  return screen.findByRole('table', {
    name: /Critères, du plus au moins important/,
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('AdminCriteriaPage', () => {
  it('shows the criteria of the configuration in tie-break order', async () => {
    renderPage()

    const table = await criteriaTable()
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('Score d’anglais')
    expect(rows[1]).toHaveTextContent('Moyenne générale (GPA)')
    expect(screen.getByRole('textbox', { name: 'Poids de Score d’anglais' })).toHaveValue('0.3')
    expect(
      screen.getByRole('textbox', {
        name: 'Valeur du seuil de Score d’anglais',
      }),
    ).toHaveValue('600')
    expect(
      screen.getByRole('textbox', {
        name: 'Valeur du seuil de Moyenne générale (GPA)',
      }),
    ).toBeDisabled()
  })

  it('saves the whole configuration with the edited weight and the new order', async () => {
    const user = userEvent.setup()
    const saved = { ...configuration, tieBreakOrder: ['gpa', 'english_score'] }
    const fetchMock = renderPage({ 'PUT /configurations/1': { body: saved } })

    await criteriaTable()
    await user.click(
      screen.getByRole('button', {
        name: 'Monter Moyenne générale (GPA) dans l’ordre de départage',
      }),
    )
    const weight = screen.getByRole('textbox', {
      name: 'Poids de Moyenne générale (GPA)',
    })
    await user.clear(weight)
    await user.type(weight, '0,6')
    await user.click(screen.getByRole('button', { name: 'Enregistrer la configuration' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Configuration enregistrée.')
    expect(sentBodies(fetchMock)).toEqual([
      {
        name: 'Configuration par défaut',
        algorithm: 'gale-shapley',
        criteria: [
          { attribute: 'gpa', weight: 0.6, divisor: 4 },
          {
            attribute: 'english_score',
            weight: 0.3,
            divisor: 990,
            threshold: { type: 'minimum', value: 600 },
          },
        ],
        tieBreakOrder: ['gpa', 'english_score'],
      },
    ])
  })

  it('shows the algorithm of the configuration and saves the chosen one', async () => {
    const user = userEvent.setup()
    const fetchMock = renderPage({
      'PUT /configurations/1': { body: { ...configuration, algorithm: 'min-cost' } },
    })

    const algorithm = await screen.findByRole('combobox', { name: 'Algorithme d’affectation' })
    expect(algorithm).toHaveValue('gale-shapley')
    await user.selectOptions(algorithm, 'min-cost')
    await user.click(screen.getByRole('button', { name: 'Enregistrer la configuration' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Configuration enregistrée.')
    expect(sentBodies(fetchMock)).toEqual([expect.objectContaining({ algorithm: 'min-cost' })])
    expect(algorithm).toHaveValue('min-cost')
  })

  it('adds an unused attribute and removes a criterion', async () => {
    const user = userEvent.setup()
    const fetchMock = renderPage({
      'PUT /configurations/1': { body: configuration },
    })

    await criteriaTable()
    await user.selectOptions(
      screen.getByRole('combobox', {
        name: 'Attribut à ajouter comme critère',
      }),
      'absences',
    )
    await user.click(screen.getByRole('button', { name: 'Ajouter le critère' }))
    await user.click(
      screen.getByRole('button', {
        name: 'Retirer le critère Score d’anglais',
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Enregistrer la configuration' }))

    await screen.findByRole('status')
    expect(sentBodies(fetchMock)[0]).toMatchObject({
      criteria: [
        { attribute: 'gpa', weight: 0.5, divisor: 4 },
        { attribute: 'absences', weight: 1, divisor: 1 },
      ],
      tieBreakOrder: ['gpa', 'absences'],
    })
  })

  it('does not send a divisor of zero and explains it next to the field', async () => {
    const user = userEvent.setup()
    const fetchMock = renderPage()

    await criteriaTable()
    const divisor = screen.getByRole('textbox', {
      name: 'Diviseur de Moyenne générale (GPA)',
    })
    await user.clear(divisor)
    await user.type(divisor, '0')
    await user.click(screen.getByRole('button', { name: 'Enregistrer la configuration' }))

    expect(divisor).toHaveAttribute('aria-invalid', 'true')
    expect(
      screen.getByText('Indiquez un nombre strictement positif (ex. 4 pour un GPA sur 4).'),
    ).toBeInTheDocument()
    expect(sentBodies(fetchMock)).toEqual([])
  })

  it('shows a server error on the field of the criterion it refers to', async () => {
    const user = userEvent.setup()
    renderPage({
      'PUT /configurations/1': {
        status: 400,
        body: {
          statusCode: 400,
          error: 'Bad Request',
          message: 'La configuration n’est pas valide.',
          errors: [
            {
              field: 'criteria[1].divisor',
              message: 'Le diviseur doit être positif.',
            },
          ],
        },
      },
    })

    await criteriaTable()
    await user.click(screen.getByRole('button', { name: 'Enregistrer la configuration' }))

    const divisor = await screen.findByRole('textbox', {
      name: 'Diviseur de Moyenne générale (GPA)',
    })
    expect(divisor).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Le diviseur doit être positif.')).toBeInTheDocument()
  })
})
