import { createContext, useContext } from 'react'
import type { Account } from '../api/client'

export type AuthState = { status: 'loading' } | { status: 'ready'; user: Account | null }

export type AuthValue = {
  state: AuthState
  login: (email: string, password: string) => Promise<Account>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthValue | null>(null)

export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useAuth must be used inside an AuthProvider.')
  }
  return value
}
