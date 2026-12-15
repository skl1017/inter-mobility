import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { Account } from '../api/client'
import AuthProvider from '../auth/AuthProvider'
import RequireRole from '../auth/RequireRole'
import LoginPage from '../pages/LoginPage'

// Renders the login page and both spaces at `path`. `adminPage` is the admin
// home page, so tests can replace it.
export function renderApp(path: string, adminPage: ReactNode = <h1>Accueil admin</h1>) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireRole role="admin" />}>
            <Route path="/admin" element={adminPage} />
          </Route>
          <Route element={<RequireRole role="student" />}>
            <Route path="/student" element={<h1>Accueil étudiant</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

export const admin: Account = { id: 1, email: 'admin@example.org', role: 'admin' }
export const student: Account = { id: 2, email: 'etudiant1@example.org', role: 'student' }
