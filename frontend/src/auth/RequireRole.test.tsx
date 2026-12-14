import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import AppLayout from '../layouts/AppLayout'
import { mockFetch } from '../test/fetch'
import { admin, renderApp, student } from '../test/render'

describe('RequireRole', () => {
  it('sends a visitor without session to the login page', async () => {
    mockFetch({ 'GET /auth/me': { status: 401 } })
    renderApp('/admin')

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  })

  it('refuses the admin space to a student', async () => {
    mockFetch({ 'GET /auth/me': { body: student } })
    renderApp('/admin')

    expect(
      await screen.findByRole('heading', { name: 'Cet espace ne vous est pas accessible' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Accueil admin' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retourner à mon espace' })).toHaveAttribute(
      'href',
      '/student',
    )
  })

  it('opens the admin space to an admin', async () => {
    mockFetch({ 'GET /auth/me': { body: admin } })
    renderApp('/admin')

    expect(await screen.findByRole('heading', { name: 'Accueil admin' })).toBeInTheDocument()
  })
})

describe('AppLayout', () => {
  const layout = (
    <AppLayout
      label="Espace administration"
      initials="AD"
      homePath="/admin"
      navigation={[{ label: 'Vue d’ensemble', to: '/admin', end: true }]}
      note={{ title: 'Note', text: 'Texte' }}
    />
  )

  it('shows the account and logs out back to the login page', async () => {
    mockFetch({
      'GET /auth/me': { body: admin },
      'POST /auth/logout': { status: 204 },
    })
    renderApp('/admin', layout)

    expect(await screen.findByText('admin@example.org')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Se déconnecter' }))

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  })
})
