import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import '../../App.css'

export function LoginPage() {
  const { user, loading, connectionError, login } = useAuth()
  const [identifier, setIdentifier] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [submitting, setSubmitting] = useState(false)
  const location = useLocation(); const navigate = useNavigate()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setSubmitting(true)
    try {
      await login(identifier, password)
      const destination = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/'
      navigate(destination, { replace: true })
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not log in.') }
    finally { setSubmitting(false) }
  }
  if (loading) return <main className="loading-page">Loading Billiontags CRM…</main>
  if (user) return <Navigate to="/" replace />
  return <>
    {connectionError && <div className="connection-notice" role="status">{connectionError}</div>}
    <main className="login-page"><section className="login-card" aria-label="Billiontags login">
      <div className="login-brand"><img src="/brand-logo.png" alt="Billiontags" /></div>
      <form className="login-form" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="login-username">Email or username</label>
        <input id="login-username" type="text" autoComplete="username" placeholder="Email or username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} required />
        <label className="visually-hidden" htmlFor="login-password">Password</label>
        <input id="login-password" type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        {error && <p className="login-error" role="alert">{error}</p>}
        <button type="submit" disabled={submitting}>{submitting ? 'Logging in…' : 'Log in'}</button>
      </form>
    </section></main>
  </>
}
