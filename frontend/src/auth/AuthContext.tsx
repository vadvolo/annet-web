import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AUTH_ERROR_EVENT, clearCredentials, getCredentials, hasToken, setCredentials } from '@/lib/api'

interface AuthState {
  authenticated: boolean
  base: string
  login: (creds: { base: string; token: string }) => void
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authenticated, setAuthenticated] = useState(hasToken())
  const [base, setBase] = useState(getCredentials().base)

  const logout = useCallback(() => {
    clearCredentials()
    setAuthenticated(false)
  }, [])

  const login = useCallback((creds: { base: string; token: string }) => {
    setCredentials(creds)
    setBase(getCredentials().base)
    setAuthenticated(true)
  }, [])

  // A 401 from any request forces logout so the user re-enters a valid token.
  useEffect(() => {
    const handler = () => setAuthenticated(false)
    window.addEventListener(AUTH_ERROR_EVENT, handler)
    return () => window.removeEventListener(AUTH_ERROR_EVENT, handler)
  }, [])

  const value = useMemo(() => ({ authenticated, base, login, logout }), [authenticated, base, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
