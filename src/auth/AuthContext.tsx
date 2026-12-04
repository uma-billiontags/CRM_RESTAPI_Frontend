import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type User = { username: string; email: string; first_name: string; is_superuser: boolean; groups: string[]; dashboard: 'client' | 'welcome' | 'staff' }
type AuthResponse = { authenticated: boolean; user: User }
type AuthValue = { user: User | null; loading: boolean; connectionError: string; login: (username: string, password: string) => Promise<void>; logout: () => Promise<void> }
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const AuthContext = createContext<AuthValue | null>(null)

function csrfToken() {
  const cookie = document.cookie.split('; ').find((item) => item.startsWith('csrftoken='))
  return cookie ? decodeURIComponent(cookie.slice('csrftoken='.length)) : ''
}
async function ensureCsrfCookie() {
  const response = await fetch(`${API_BASE_URL}/api/auth/csrf/`, { credentials: 'include' })
  if (!response.ok) throw new Error('Could not initialize secure login. Is Django running?')
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [connectionError, setConnectionError] = useState('')
  useEffect(() => {
    let active = true
    async function restoreSession() {
      try {
        await ensureCsrfCookie()
        const response = await fetch(`${API_BASE_URL}/api/auth/me/`, { credentials: 'include' })
        if (response.ok) { const result = (await response.json()) as AuthResponse; if (active) setUser(result.user) }
        else if (response.status !== 401) throw new Error('Could not check your login session.')
      } catch (error) {
        if (active) setConnectionError(error instanceof Error ? error.message : 'Django API is unavailable.')
      } finally { if (active) setLoading(false) }
    }
    void restoreSession()
    return () => { active = false }
  }, [])
  const login = useCallback(async (username: string, password: string) => {
    await ensureCsrfCookie()
    const response = await fetch(`${API_BASE_URL}/api/auth/login/`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrfToken() }, body: JSON.stringify({ username, password }) })
    const result = await response.json()
    if (!response.ok) throw new Error(result.detail || 'Login failed.')
    setUser((result as AuthResponse).user); setConnectionError('')
  }, [])
  const logout = useCallback(async () => {
    await ensureCsrfCookie()
    const response = await fetch(`${API_BASE_URL}/api/auth/logout/`, { method: 'POST', credentials: 'include', headers: { 'X-CSRFToken': csrfToken() } })
    if (!response.ok) throw new Error('Could not log out.')
    setUser(null)
  }, [])
  const value = useMemo(() => ({ user, loading, connectionError, login, logout }), [user, loading, connectionError, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider.')
  return value
}
