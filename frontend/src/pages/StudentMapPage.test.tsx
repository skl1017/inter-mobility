import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import L from 'leaflet'
import { MemoryRouter } from 'react-router-dom'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mockFetch, type MockResponse } from '../test/fetch'
import StudentMapPage from './StudentMapPage'

const base = { seats: 5, minGpa: 3, minEnglishScore: 800, sourceUrl: 'https://example.org' }
const leuven = {
  ...base,
  id: 8,
  name: 'KU Leuven',
  city: 'Louvain',
  country: 'Belgique',
  latitude: 50.878,
  longitude: 4.7,
}
const delft = {
  ...base,
  id: 4,
  name: 'TU Delft',
  city: 'Delft',
  country: 'Pays-Bas',
  latitude: 52.002,
  longitude: 4.37,
}
const auckland = {
  ...base,
  id: 40,
  name: 'University of Auckland',
  city: 'Auckland',
  country: 'Nouvelle-Zélande',
  latitude: -36.85,
  longitude: 174.77,
}

const catalogue: MockResponse = {
  body: { items: [leuven, delft, auckland], page: 1, limit: 100, total: 3 },
}

async function renderMap() {
  mockFetch({ 'GET /destinations?limit=100': catalogue })
  render(<StudentMapPage />, { wrapper: MemoryRouter })
  return screen.findByRole('group', { name: 'Carte du monde' })
}

// jsdom has no layout: Leaflet needs a size to place the map. It also
// needs 3D transforms to accept any zoom level, and no animation to test at once.
beforeAll(() => {
  Object.assign(L.Browser, { any3d: true })
  L.Map.mergeOptions({ zoomAnimation: false })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(560)
})
afterAll(() => {
  vi.restoreAllMocks()
})

const cluster = () => screen.queryByRole('button', { name: '2 destinations, zoomer' })
const point = (name: RegExp) => screen.queryByRole('link', { name })

describe('StudentMapPage', () => {
  it('gathers close universities into one marker', async () => {
    await renderMap()
    expect(cluster()).toBeInTheDocument()
    expect(point(/KU Leuven/)).not.toBeInTheDocument()
  })

  it('turns with the slider, up to the other side of the world', async () => {
    await renderMap()
    const slider = screen.getByRole('slider', { name: 'Faire tourner la carte' })
    fireEvent.change(slider, { target: { value: '170' } })

    expect(slider).toHaveAttribute('aria-valuetext', 'Longitude 170° est')
    expect(point(/University of Auckland, Auckland, Nouvelle-Zélande/)).toHaveAttribute(
      'href',
      '/student/destinations/40',
    )
  })

  it('opens a group with the keyboard, then gathers it again on zoom out', async () => {
    const map = await renderMap()
    const user = userEvent.setup()
    cluster()!.focus()
    await user.keyboard('{Enter}')

    expect(point(/KU Leuven/)).toBeInTheDocument()
    expect(point(/TU Delft/)).toBeInTheDocument()
    expect(cluster()).not.toBeInTheDocument()
    expect(map).toHaveFocus()

    const zoomOut = screen.getByRole('button', { name: 'Dézoomer' })
    for (let i = 0; i < 10; i++) await user.click(zoomOut)
    expect(cluster()).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/^Zoom ×1$/)
    expect(zoomOut).toHaveAttribute('aria-disabled', 'true')
  })

  it('zooms with the button', async () => {
    await renderMap()
    await userEvent.click(screen.getByRole('button', { name: 'Zoomer' }))
    expect(screen.getByRole('status')).toHaveTextContent('Zoom ×2')
  })

  it('shows the error of the API with a retry', async () => {
    mockFetch({ 'GET /destinations?limit=100': { status: 500, body: { message: 'Panne.' } } })
    render(<StudentMapPage />, { wrapper: MemoryRouter })

    expect(await screen.findByRole('alert')).toHaveTextContent('Panne.')
    mockFetch({ 'GET /destinations?limit=100': catalogue })
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('group', { name: 'Carte du monde' })).toBeInTheDocument()
  })
})
