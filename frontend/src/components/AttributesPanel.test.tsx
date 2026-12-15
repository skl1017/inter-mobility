import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockFetch, type MockResponse } from '../test/fetch'
import AttributesPanel from './AttributesPanel'

const attributes = [
  { key: 'absences', name: 'Nombre d’absences', type: 'integer' as const, generation: { min: 0, max: 20 } },
  { key: 'gpa', name: 'Moyenne générale (GPA)', type: 'number' as const, generation: { min: 0, max: 4 } },
]

function renderPanel(routes: Record<string, MockResponse> = {}) {
  const fetchMock = mockFetch(routes)
  const onChanged = vi.fn()
  render(<AttributesPanel attributes={attributes} onChanged={onChanged} />)
  return { fetchMock, onChanged }
}

// Body sent by one method, in order.
function sentBodies(fetchMock: ReturnType<typeof mockFetch>, method: string) {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === method)
    .map(([, init]) => JSON.parse(String(init?.body)))
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('AttributesPanel', () => {
  it('creates an attribute with its generation parameters', async () => {
    const user = userEvent.setup()
    const created = {
      key: 'motivation',
      name: 'Lettre de motivation',
      type: 'integer',
      generation: { min: 0, max: 20 },
    }
    const { fetchMock, onChanged } = renderPanel({ 'POST /attributes': { status: 201, body: created } })

    await user.type(screen.getByLabelText('Clé'), 'motivation')
    await user.type(screen.getByLabelText('Nom affiché'), 'Lettre de motivation')
    await user.clear(screen.getByLabelText('Maximum'))
    await user.type(screen.getByLabelText('Maximum'), '20')
    await user.click(screen.getByRole('button', { name: 'Créer l’attribut' }))

    expect(await screen.findByRole('status')).toHaveTextContent('créé et généré pour tous les étudiants')
    expect(sentBodies(fetchMock, 'POST')).toEqual([
      { key: 'motivation', name: 'Lettre de motivation', type: 'integer', generation: { min: 0, max: 20 } },
    ])
    expect(onChanged).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ key: 'motivation' })]),
    )
  })

  it('does not send an invalid key and explains it next to the field', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPanel()

    const key = screen.getByLabelText('Clé')
    await user.type(key, 'Lettre motivation')
    await user.type(screen.getByLabelText('Nom affiché'), 'Lettre')
    await user.click(screen.getByRole('button', { name: 'Créer l’attribut' }))

    expect(key).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText(/lettres minuscules, chiffres et _/)).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST')).toEqual([])
  })

  it('shows the server error when the key is already used', async () => {
    const user = userEvent.setup()
    renderPanel({
      'POST /attributes': {
        status: 409,
        body: {
          statusCode: 409,
          error: 'Conflict',
          message: 'L’attribut « gpa » existe déjà.',
        },
      },
    })

    await user.type(screen.getByLabelText('Clé'), 'gpa')
    await user.type(screen.getByLabelText('Nom affiché'), 'Doublon')
    await user.click(screen.getByRole('button', { name: 'Créer l’attribut' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('existe déjà')
  })

  it('renames the chosen attribute and keeps its key', async () => {
    const user = userEvent.setup()
    const renamed = { ...attributes[0], name: 'Absences non justifiées' }
    const { fetchMock, onChanged } = renderPanel({
      'PATCH /attributes/absences': { body: renamed },
    })

    await user.type(screen.getByLabelText('Nouveau nom'), 'Absences non justifiées')
    await user.click(screen.getByRole('button', { name: 'Renommer' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Absences non justifiées')
    expect(sentBodies(fetchMock, 'PATCH')).toEqual([{ name: 'Absences non justifiées' }])
    expect(onChanged).toHaveBeenCalledWith([renamed, attributes[1]])
  })
})
