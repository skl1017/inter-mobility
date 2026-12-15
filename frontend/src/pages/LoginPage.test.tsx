import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { mockFetch } from '../test/fetch'
import { admin, renderApp, student } from '../test/render'

const loggedOut = { 'GET /auth/me': { status: 401, body: { message: 'Connectez-vous.' } } }

async function submit(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(await screen.findByLabelText('Adresse email'), email)
  await user.type(screen.getByLabelText('Mot de passe'), password)
  await user.click(screen.getByRole('button', { name: 'Se connecter' }))
}

describe('LoginPage', () => {
  it('sends an admin to the admin space', async () => {
    const fetchMock = mockFetch({ ...loggedOut, 'POST /auth/login': { body: admin } })
    renderApp('/login')

    await submit('admin@example.org', 'secret')

    expect(await screen.findByRole('heading', { name: 'Accueil admin' })).toBeInTheDocument()
    const [, init] = fetchMock.mock.calls[1]
    expect(JSON.parse(String(init?.body))).toEqual({
      email: 'admin@example.org',
      password: 'secret',
    })
  })

  it('sends a student to the student space', async () => {
    mockFetch({ ...loggedOut, 'POST /auth/login': { body: student } })
    renderApp('/login')

    await submit('etudiant1@example.org', 'secret')

    expect(await screen.findByRole('heading', { name: 'Accueil étudiant' })).toBeInTheDocument()
  })

  it('shows the error of wrong credentials and enables the button again', async () => {
    mockFetch({
      ...loggedOut,
      'POST /auth/login': {
        status: 401,
        body: { statusCode: 401, message: 'Email ou mot de passe incorrect.' },
      },
    })
    renderApp('/login')

    await submit('admin@example.org', 'wrong')

    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou mot de passe incorrect.')
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeEnabled()
  })

  it('links a field error to its field', async () => {
    mockFetch({
      ...loggedOut,
      'POST /auth/login': {
        status: 400,
        body: {
          statusCode: 400,
          message: 'Les données envoyées ne sont pas valides.',
          errors: [
            {
              field: 'email',
              message: 'Saisissez une adresse email, par exemple nom@example.org.',
            },
          ],
        },
      },
    })
    renderApp('/login')

    await submit('admin', 'secret')

    const email = await screen.findByLabelText('Adresse email')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Saisissez une adresse email, par exemple nom@example.org.')
    expect(screen.getByLabelText('Mot de passe')).not.toHaveAttribute('aria-invalid')
  })

  it('shows a message when the API is unreachable', async () => {
    const fetchMock = mockFetch(loggedOut)
    renderApp('/login')
    await screen.findByLabelText('Adresse email')
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await submit('admin@example.org', 'secret')

    expect(await screen.findByRole('alert')).toHaveTextContent('Le serveur est injoignable.')
  })

  it('skips the form when a session already exists', async () => {
    mockFetch({ 'GET /auth/me': { body: admin } })
    renderApp('/login')

    expect(await screen.findByRole('heading', { name: 'Accueil admin' })).toBeInTheDocument()
  })
})
