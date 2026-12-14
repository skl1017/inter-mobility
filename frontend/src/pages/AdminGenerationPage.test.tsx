import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockFetch, type MockResponse } from '../test/fetch'
import AdminGenerationPage from './AdminGenerationPage'

const fields = [
  {
    key: 'gpa',
    name: 'Moyenne générale (GPA)',
    type: 'number',
    generation: { min: 0, max: 4 },
    seed: null,
    effectiveSeed: 42,
  },
  {
    key: 'associative_life',
    name: 'Engagement associatif',
    type: 'boolean',
    generation: { probability: 0.3 },
    seed: null,
    effectiveSeed: 42,
  },
  {
    key: 'wishes',
    name: 'Vœux',
    type: null,
    generation: null,
    seed: null,
    effectiveSeed: 42,
  },
]

function generation(seed: number, gpaSeed: number | null = null) {
  return {
    seed,
    fields: fields.map((field) =>
      field.key === 'gpa'
        ? { ...field, seed: gpaSeed, effectiveSeed: gpaSeed ?? seed }
        : { ...field, effectiveSeed: seed },
    ),
  }
}

function renderPage(routes: Record<string, MockResponse>) {
  const fetchMock = mockFetch({
    'GET /generation': { body: generation(42) },
    ...routes,
  })
  render(
    <MemoryRouter>
      <AdminGenerationPage />
    </MemoryRouter>,
  )
  return fetchMock
}

// Body sent by the regeneration calls, in order.
function sentBodies(fetchMock: ReturnType<typeof mockFetch>) {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'POST')
    .map(([, init]) => JSON.parse(String(init?.body)))
}

async function rowOf(name: string) {
  const table = await screen.findByRole('table', {
    name: 'Seed de chaque champ',
  })
  return within(table).getByRole('row', { name: new RegExp(name) })
}

const regenerated = {
  regenerated: ['gpa'],
  studentCount: 3,
  generation: generation(42, 5),
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('AdminGenerationPage', () => {
  it('shows the global seed and one row per field, wishes included', async () => {
    renderPage({})

    expect(await screen.findByLabelText('Seed globale')).toHaveValue('42')
    const gpa = await rowOf('Moyenne générale')
    expect(within(gpa).getByRole('cell', { name: 'de 0 à 4' })).toBeInTheDocument()
    expect(within(gpa).getByRole('cell', { name: '42' })).toBeInTheDocument()
    expect(within(await rowOf('Vœux')).getByRole('cell', { name: '42' })).toBeInTheDocument()
  })

  it('regenerates everything with the typed global seed', async () => {
    const fetchMock = renderPage({
      'POST /generation/regenerate': {
        body: {
          regenerated: ['gpa'],
          studentCount: 3,
          generation: generation(7),
        },
      },
    })
    const user = userEvent.setup()
    await screen.findByLabelText('Seed globale')

    await user.clear(screen.getByLabelText('Seed globale'))
    await user.type(screen.getByLabelText('Seed globale'), '7')
    await user.click(screen.getByRole('button', { name: 'Régénérer toutes les données' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Données régénérées')
    expect(sentBodies(fetchMock)).toEqual([{ seed: 7, targets: 'all' }])
  })

  it('regenerates one field with its own seed, or with the global seed when empty', async () => {
    const fetchMock = renderPage({
      'POST /generation/regenerate': { body: regenerated },
    })
    const user = userEvent.setup()
    const gpa = await rowOf('Moyenne générale')

    await user.type(within(gpa).getByLabelText('Seed propre de Moyenne générale (GPA)'), '5')
    await user.click(within(gpa).getByRole('button', { name: 'Régénérer' }))
    await screen.findByRole('status')

    await user.clear(within(gpa).getByLabelText('Seed propre de Moyenne générale (GPA)'))
    await user.click(within(gpa).getByRole('button', { name: 'Régénérer' }))
    await vi.waitFor(() => expect(sentBodies(fetchMock)).toHaveLength(2))

    expect(sentBodies(fetchMock)).toEqual([
      { seeds: { gpa: 5 }, targets: ['gpa'] },
      { seeds: { gpa: null }, targets: ['gpa'] },
    ])
  })

  it('refuses an invalid seed before sending anything, and says why next to the field', async () => {
    const fetchMock = renderPage({})
    const user = userEvent.setup()
    await screen.findByLabelText('Seed globale')

    await user.clear(screen.getByLabelText('Seed globale'))
    await user.type(screen.getByLabelText('Seed globale'), '-1')
    await user.click(screen.getByRole('button', { name: 'Régénérer toutes les données' }))

    expect(sentBodies(fetchMock)).toEqual([])
    const input = screen.getByLabelText('Seed globale')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription(/entier entre 0 et 2147483647/)
  })

  it('shows the server error of a field next to that field', async () => {
    renderPage({
      'POST /generation/regenerate': {
        status: 400,
        body: {
          statusCode: 400,
          message: 'Les données envoyées ne sont pas valides.',
          errors: [{ field: 'seeds.gpa', message: 'Seed refusée par le serveur.' }],
        },
      },
    })
    const user = userEvent.setup()
    const gpa = await rowOf('Moyenne générale')

    await user.click(within(gpa).getByRole('button', { name: 'Régénérer' }))

    expect(await within(gpa).findByText('Seed refusée par le serveur.')).toBeInTheDocument()
    expect(within(gpa).getByLabelText('Seed propre de Moyenne générale (GPA)')).toHaveAccessibleDescription(
      /Seed refusée par le serveur/,
    )
  })

  it('updates the view with the server answer after a success', async () => {
    renderPage({ 'POST /generation/regenerate': { body: regenerated } })
    const user = userEvent.setup()
    const gpa = await rowOf('Moyenne générale')

    await user.type(within(gpa).getByLabelText('Seed propre de Moyenne générale (GPA)'), '5')
    await user.click(within(gpa).getByRole('button', { name: 'Régénérer' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Données régénérées : Moyenne générale (GPA) (3 étudiants).',
    )
    expect(
      within(await rowOf('Moyenne générale')).getByLabelText('Seed propre de Moyenne générale (GPA)'),
    ).toHaveValue('5')
    expect(screen.getByRole('link', { name: 'Voir les étudiants' })).toHaveAttribute(
      'href',
      '/admin/students',
    )
  })

  it('fills a field with a random seed', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    renderPage({})
    const user = userEvent.setup()
    const gpa = await rowOf('Moyenne générale')

    await user.click(within(gpa).getByRole('button', { name: 'Tirer au hasard' }))

    expect(within(gpa).getByLabelText('Seed propre de Moyenne générale (GPA)')).toHaveValue('1073741824')
  })
})
