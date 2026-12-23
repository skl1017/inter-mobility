import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { mockFetch, type MockResponse } from '../test/fetch'
import StudentWishesPage from './StudentWishesPage'

const destination = (id: number, name: string, city: string, country: string) => ({
  id,
  name,
  city,
  country,
  latitude: 0,
  longitude: 0,
  seats: 10,
  minGpa: 3,
  minEnglishScore: 800,
  sourceUrl: `https://www.wikidata.org/wiki/Q${id}`,
})

const tokyo = destination(22, 'University of Tokyo', 'Tokyo', 'Japon')
const leuven = destination(8, 'KU Leuven', 'Louvain', 'Belgique')
const oxford = destination(1, 'University of Oxford', 'Oxford', 'Royaume-Uni')
const catalogue = [leuven, tokyo, oxford]

const wishOf = (rank: number, { id, name, city, country }: typeof tokyo) => ({
  rank,
  destination: { id, name, city, country },
})

function routes(extra: Record<string, MockResponse> = {}): Record<string, MockResponse> {
  return {
    'GET /destinations?limit=100': {
      body: { items: catalogue, page: 1, limit: 100, total: catalogue.length },
    },
    'GET /me/wishes': { body: [wishOf(1, tokyo), wishOf(2, leuven)] },
    ...extra,
  }
}

// Names of the wishes, in the order shown.
async function wishNames(): Promise<string[]> {
  const list = await screen.findByRole('list')
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.querySelector('strong')?.textContent ?? '')
}

describe('StudentWishesPage', () => {
  it('shows the wishes of the student, favourite first', async () => {
    mockFetch(routes())
    render(<StudentWishesPage />)

    expect(await wishNames()).toEqual(['University of Tokyo', 'KU Leuven'])
    expect(screen.getByRole('heading', { name: 'Mes vœux (2 sur 5)' })).toBeInTheDocument()
    expect(screen.getByText('Vœu 1')).toBeInTheDocument()
  })

  it('reorders the wishes with buttons and says so to screen readers', async () => {
    mockFetch(routes())
    render(<StudentWishesPage />)
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Monter KU Leuven' }))

    expect(await wishNames()).toEqual(['KU Leuven', 'University of Tokyo'])
    expect(screen.getByText('KU Leuven passe en vœu 1.')).toBeInTheDocument()
    expect(screen.getByText('Vous avez des modifications non enregistrées.')).toBeInTheDocument()
  })

  it('keeps a button at the end of the list focusable but without effect', async () => {
    mockFetch(routes())
    render(<StudentWishesPage />)
    const up = await screen.findByRole('button', { name: 'Monter University of Tokyo' })

    expect(up).toHaveAttribute('aria-disabled', 'true')
    await userEvent.setup().click(up)

    expect(await wishNames()).toEqual(['University of Tokyo', 'KU Leuven'])
  })

  it('adds a destination at the end and removes another', async () => {
    mockFetch(routes())
    render(<StudentWishesPage />)
    const user = userEvent.setup()
    const select = await screen.findByRole('combobox', { name: 'Destination à ajouter' })

    expect(within(select).queryByRole('option', { name: /University of Tokyo/ })).toBeNull()
    await user.selectOptions(select, String(oxford.id))
    await user.click(screen.getByRole('button', { name: 'Ajouter' }))
    await user.click(screen.getByRole('button', { name: 'Retirer University of Tokyo' }))

    expect(await wishNames()).toEqual(['KU Leuven', 'University of Oxford'])
    expect(select).toHaveFocus()
  })

  it('refuses a sixth wish and explains why', async () => {
    const five = [1, 2, 3, 4, 5].map((id) => destination(100 + id, `Université ${id}`, 'Ville', 'Pays'))
    mockFetch({
      ...routes(),
      'GET /destinations?limit=100': {
        body: { items: [...five, oxford], page: 1, limit: 100, total: 6 },
      },
      'GET /me/wishes': { body: five.map((item, index) => wishOf(index + 1, item)) },
    })
    render(<StudentWishesPage />)

    expect(await screen.findByRole('button', { name: 'Ajouter' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(
      screen.getByText('Vous avez déjà 5 vœux : retirez-en un pour en ajouter un autre.'),
    ).toBeInTheDocument()
  })

  it('saves the list in its order and confirms', async () => {
    const fetchMock = mockFetch(
      routes({ 'PUT /me/wishes': { body: [wishOf(1, leuven), wishOf(2, tokyo)] } }),
    )
    render(<StudentWishesPage />)
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Monter KU Leuven' }))
    await user.click(screen.getByRole('button', { name: 'Enregistrer mes vœux' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Vos vœux sont enregistrés.')
    const [, init] = fetchMock.mock.calls.at(-1)!
    expect(init?.method).toBe('PUT')
    expect(JSON.parse(String(init?.body))).toEqual({ destinationIds: [8, 22] })
  })

  it('shows a server error next to the wish it concerns', async () => {
    mockFetch(
      routes({
        'PUT /me/wishes': {
          status: 400,
          body: {
            statusCode: 400,
            message: 'Les vœux ne sont pas valides.',
            errors: [
              {
                field: 'destinationIds[1]',
                message: 'La destination 8 n’existe pas. Choisissez une destination du catalogue.',
              },
            ],
          },
        },
      }),
    )
    render(<StudentWishesPage />)

    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Enregistrer mes vœux' }))

    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(
      await within(items[1]).findByText(/La destination 8 n’existe pas/),
    ).toBeInTheDocument()
  })

  it('offers to retry when the wishes cannot be loaded', async () => {
    mockFetch(routes({ 'GET /me/wishes': { status: 500, body: { message: 'Erreur interne.' } } }))
    render(<StudentWishesPage />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne.')
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
  })
})
