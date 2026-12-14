import { Link, Navigate, Outlet } from 'react-router-dom'
import type { Role } from '../api/client'
import { useAuth } from './AuthContext'
import { homePath } from './homePath'

// Hides a space from visitors without the right role. Only a convenience:
// the API checks permissions on every route.
function RequireRole({ role }: { role: Role }) {
  const { state } = useAuth()

  if (state.status === 'loading') {
    return <p role="status">Chargement de votre session…</p>
  }
  if (!state.user) {
    return <Navigate to="/login" replace />
  }
  if (state.user.role !== role) {
    return (
      <main className="centered-page">
        <section className="page-section">
          <p className="eyebrow">Accès refusé</p>
          <h1>Cet espace ne vous est pas accessible</h1>
          <p className="page-intro">Votre compte n’a pas les droits nécessaires pour cette page.</p>
          <Link to={homePath[state.user.role]}>Retourner à mon espace</Link>
        </section>
      </main>
    )
  }
  return <Outlet />
}

export default RequireRole
