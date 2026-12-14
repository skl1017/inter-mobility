import { type FormEvent, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { homePath } from '../auth/homePath'

type Field = 'email' | 'password'

function LoginPage() {
  const { state, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({})

  // Already logged in, or just logged in: go to the account's space.
  if (state.status === 'ready' && state.user) {
    return <Navigate to={homePath[state.user.role]} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    setFieldErrors({})
    try {
      await login(email.trim(), password)
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message)
        setFieldErrors(Object.fromEntries(caught.errors.map(({ field, message }) => [field, message])))
      } else {
        setError('Une erreur inconnue est survenue. Réessayez.')
      }
      setSubmitting(false)
    }
  }

  return (
    <main className="centered-page">
      <section className="login-card" aria-labelledby="login-heading">
        <p className="eyebrow">Inter mobilité</p>
        <h1 id="login-heading">Connexion</h1>
        <p className="page-intro">Connectez-vous avec le compte fourni par l’école.</p>

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        <form className="form" noValidate onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="email">Adresse email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={fieldErrors.email ? true : undefined}
              aria-describedby={fieldErrors.email ? 'email-error' : undefined}
            />
            {fieldErrors.email && (
              <p className="field-error" id="email-error">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="password">Mot de passe</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={fieldErrors.password ? true : undefined}
              aria-describedby={fieldErrors.password ? 'password-error' : undefined}
            />
            {fieldErrors.password && (
              <p className="field-error" id="password-error">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button className="button" type="submit" disabled={submitting}>
            {submitting ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default LoginPage
