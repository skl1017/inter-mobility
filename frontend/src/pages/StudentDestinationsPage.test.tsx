import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { mockFetch, type MockResponse } from '../test/fetch'
import StudentDestinationPage from './StudentDestinationPage'
import StudentDestinationsPage from './StudentDestinationsPage'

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
const leuven = { ...tokyo, id: 8, name: 'KU Leuven', city: 'Louvain', country: 'Belgique' }

const page = (items: unknown[], total = items.length, number = 1) => ({
  body: { items, page: number, limit: 20, total },
})

function routes(extra: Record<string, MockResponse> = {}): Record<string, MockResponse> {
  return {
    'GET /destinations/countries': { body: ['Belgique', 'Japon'] },
    'GET /destinations?page=1&limit=20': page([leuven, tokyo]),
    ...extra,
  }
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/student/destinations" element={<StudentDestinationsPage />} />
        <Route path="/student/destinations/:destinationId" element={<StudentDestinationPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

// Path and query of the last request.
function lastRequest(fetchMock: ReturnType<typeof mockFetch>): string {
  const url = new URL(String(fetchMock.mock.calls.at(-1)![0]), 'http://localhost')
  return `${url.pathname.replace(/^\/api/, '')}${url.search}`
}

describe('StudentDestinationsPage', () => {
  it('lists the catalogue with a link to each destination', async () => {
    mockFetch(routes())
    renderAt('/student/destinations')

    expect(await screen.findByText('2 destinations trouvées.')).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Destinations, par ordre alphabétique' })
    expect(within(table).getByRole('link', { name: 'University of Tokyo' })).toHaveAttribute(
      'href',
      '/student/destinations/22',
    )
    expect(
      within(table).getByRole('row', { name: /KU Leuven Louvain Belgique 13 3,6 925/ }),
    ).toBeInTheDocument()
  })

  it('sends the filters to the API and keeps them in the address', async () => {
    const fetchMock = mockFetch(
      routes({
        'GET /destinations?country=Japon&englishScore=950&gpa=3.7&page=1&limit=20': page([tokyo]),
      }),
    )
    renderAt('/student/destinations')
    const user = userEvent.setup()

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Pays' }), 'Japon')
    await user.type(screen.getByRole('textbox', { name: 'Mon score d’anglais (sur 990)' }), '950')
    await user.type(screen.getByRole('textbox', { name: 'Mon GPA (sur 4)' }), '3,7')
    await user.click(screen.getByRole('button', { name: 'Filtrer' }))

    expect(await screen.findByText('1 destination trouvée.')).toBeInTheDocument()
    expect(lastRequest(fetchMock)).toBe(
      '/destinations?country=Japon&englishScore=950&gpa=3.7&page=1&limit=20',
    )
    expect(screen.getByRole('combobox', { name: 'Pays' })).toHaveValue('Japon')
  })

  it('explains a wrong value next to its field, without calling the API', async () => {
    const fetchMock = mockFetch(routes())
    renderAt('/student/destinations')
    const user = userEvent.setup()
    await screen.findByText('2 destinations trouvées.')
    const calls = fetchMock.mock.calls.length

    const gpa = screen.getByRole('textbox', { name: 'Mon GPA (sur 4)' })
    await user.type(gpa, '5')
    await user.click(screen.getByRole('button', { name: 'Filtrer' }))

    expect(gpa).toHaveAttribute('aria-invalid', 'true')
    expect(gpa).toHaveAccessibleDescription(/Indiquez un GPA entre 0 et 4, par exemple 3,2\./)
    expect(fetchMock.mock.calls.length).toBe(calls)
  })

  it('says when no destination matches, then clears the filters', async () => {
    mockFetch(routes({ 'GET /destinations?minSeats=50&page=1&limit=20': page([]) }))
    renderAt('/student/destinations?minSeats=50')
    const user = userEvent.setup()

    expect(
      await screen.findByText(
        'Aucune destination ne correspond à ces filtres. Élargissez votre recherche.',
      ),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Effacer les filtres' }))

    expect(await screen.findByText('2 destinations trouvées.')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Places minimum' })).toHaveValue('')
  })

  it('pages through the results', async () => {
    const fetchMock = mockFetch(
      routes({
        'GET /destinations?page=1&limit=20': page([tokyo], 45),
        'GET /destinations?page=2&limit=20': page([leuven], 45, 2),
      }),
    )
    renderAt('/student/destinations')

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Suivant' }))

    expect(await screen.findByText('Page 2 sur 3')).toBeInTheDocument()
    expect(lastRequest(fetchMock)).toBe('/destinations?page=2&limit=20')
  })

  it('offers to retry when the catalogue cannot be loaded', async () => {
    mockFetch(
      routes({
        'GET /destinations?page=1&limit=20': { status: 500, body: { message: 'Erreur interne.' } },
      }),
    )
    renderAt('/student/destinations')

    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne.')
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
  })
})

describe('StudentDestinationPage', () => {
  it('shows the access conditions and the source of a destination', async () => {
    mockFetch({ 'GET /destinations/22': { body: tokyo }, 'GET /me/wishes': { body: [] } })
    renderAt('/student/destinations/22')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'University of Tokyo' }),
    ).toBeInTheDocument()
    expect(screen.getByText('3,6 sur 4')).toBeInTheDocument()
    expect(screen.getByText('925 sur 990')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Fiche Wikidata de University of Tokyo' }),
    ).toHaveAttribute('href', tokyo.sourceUrl)
  })

  it('says when the destination does not exist', async () => {
    mockFetch({
      'GET /destinations/999': {
        status: 404,
        body: { message: 'La destination 999 n’existe pas.' },
      },
    })
    renderAt('/student/destinations/999')

    expect(
      await screen.findByRole('heading', { name: 'Destination introuvable' }),
    ).toBeInTheDocument()
  })

  it('does not call the API for an address that is not an id', () => {
    const fetchMock = mockFetch({})
    renderAt('/student/destinations/abc')

    expect(screen.getByRole('heading', { name: 'Destination introuvable' })).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('goes back to the catalogue with the same filters', async () => {
    mockFetch(
      routes({
        'GET /destinations?country=Japon&page=1&limit=20': page([tokyo]),
        'GET /destinations/22': { body: tokyo },
        'GET /me/wishes': { body: [] },
      }),
    )
    renderAt('/student/destinations?country=Japon')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('link', { name: 'University of Tokyo' }))
    await user.click(await screen.findByRole('link', { name: 'Retour au catalogue' }))

    expect(await screen.findByText('1 destination trouvée.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Pays' })).toHaveValue('Japon')
  })
})

describe('Adding a destination to the wishes', () => {
  const wish = (rank: number, { id, name, city, country }: typeof tokyo) => ({
    rank,
    destination: { id, name, city, country },
  })

  it('adds the destination as the last wish and says so', async () => {
    const fetchMock = mockFetch({
      'GET /destinations/22': { body: tokyo },
      'GET /me/wishes': { body: [wish(1, leuven)] },
      'PUT /me/wishes': { body: [wish(1, leuven), wish(2, tokyo)] },
    })
    renderAt('/student/destinations/22')
    const add = await screen.findByRole('button', {
      name: 'Ajouter University of Tokyo à mes vœux',
    })

    expect(add).toHaveAccessibleDescription(/Elle deviendra votre vœu 2/)
    await userEvent.setup().click(add)

    expect(await screen.findByText(/Cette destination est votre vœu 2\./)).toBeInTheDocument()
    expect(
      screen.getByText('University of Tokyo est ajoutée à vos vœux, en vœu 2.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Classer mes vœux' })).toHaveFocus()
    const [, init] = fetchMock.mock.calls.at(-1)!
    expect(init?.method).toBe('PUT')
    expect(JSON.parse(String(init?.body))).toEqual({ destinationIds: [8, 22] })
  })

  it('gives the rank of a destination already chosen, without moving the focus', async () => {
    mockFetch({
      'GET /destinations/22': { body: tokyo },
      'GET /me/wishes': { body: [wish(1, leuven), wish(2, tokyo)] },
    })
    renderAt('/student/destinations/22')

    expect(await screen.findByText(/Cette destination est votre vœu 2\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /à mes vœux/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Classer mes vœux' })).not.toHaveFocus()
  })

  it('explains that a sixth wish is not possible', async () => {
    const five = [1, 2, 3, 4, 5].map((id) =>
      wish(id, { ...leuven, id: 100 + id, name: `Université ${id}` }),
    )
    mockFetch({
      'GET /destinations/22': { body: tokyo },
      'GET /me/wishes': { body: five },
    })
    renderAt('/student/destinations/22')

    expect(await screen.findByText(/Vous avez déjà 5 vœux/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /à mes vœux/ })).not.toBeInTheDocument()
  })

  it('shows the message of the server when the addition fails', async () => {
    mockFetch({
      'GET /destinations/22': { body: tokyo },
      'GET /me/wishes': { body: [] },
      'PUT /me/wishes': {
        status: 400,
        body: {
          message: 'Les vœux ne sont pas valides.',
          errors: [{ field: 'destinationIds[0]', message: 'La destination 22 n’existe pas.' }],
        },
      },
    })
    renderAt('/student/destinations/22')

    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Ajouter University of Tokyo à mes vœux' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('La destination 22 n’existe pas.')
    expect(
      screen.getByRole('button', { name: 'Ajouter University of Tokyo à mes vœux' }),
    ).toBeEnabled()
  })
})
