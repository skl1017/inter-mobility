import { type ReactNode, useEffect, useState } from 'react'
import * as api from '../api/client'
import { AuthContext, type AuthState } from './AuthContext'

// Reads the session once at start-up (the cookie itself is HttpOnly), then
// keeps the logged-in account in memory.
function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    api.getMe().then(
      (user) => {
        if (active) setState({ status: 'ready', user })
      },
      () => {
        // API unreachable: treated as logged out. The login form shows the
        // error when it is submitted.
        if (active) setState({ status: 'ready', user: null })
      },
    )
    return () => {
      active = false
    }
  }, [])

  async function login(email: string, password: string) {
    const user = await api.login(email, password)
    setState({ status: 'ready', user })
    return user
  }

  // Forgets the account even if the API cannot be reached.
  async function logout() {
    try {
      await api.logout()
    } finally {
      setState({ status: 'ready', user: null })
    }
  }

  return <AuthContext.Provider value={{ state, login, logout }}>{children}</AuthContext.Provider>
}

export default AuthProvider
