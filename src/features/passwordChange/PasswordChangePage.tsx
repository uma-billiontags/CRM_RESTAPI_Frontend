import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../categories/categoriesApi'
import './passwordChange.css'

type PasswordFields = { old_password: string; new_password1: string; new_password2: string }
type ApiError = Error & { fields?: Record<string, string[]> }

const passwordHelp = [
  'Your password can’t be too similar to your other personal information.',
  'Your password must contain at least 8 characters.',
  'Your password can’t be a commonly used password.',
  'Your password can’t be entirely numeric.',
]

export function PasswordChangePage() {
  const [values, setValues] = useState<PasswordFields>({ old_password: '', new_password1: '', new_password2: '' })
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrors({})
    setMessage('')
    setBusy(true)
    try {
      const result = await apiRequest<{ detail: string }>('/api/auth/password-change/', { method: 'POST', body: values })
      setValues({ old_password: '', new_password1: '', new_password2: '' })
      setMessage(result.detail)
    } catch (error) {
      const apiError = error as ApiError
      setErrors(apiError.fields ?? { __all__: [apiError.message || 'Could not change your password.'] })
    } finally {
      setBusy(false)
    }
  }

  const field = (name: keyof PasswordFields, label: string, autoComplete: string) => (
    <div className="password-field" key={name}>
      <label htmlFor={name}>{label}: <span aria-hidden="true">*</span></label>
      <div className="password-input-column">
        <input id={name} name={name} type="password" autoComplete={autoComplete} required value={values[name]}
          onChange={(event) => setValues((previous) => ({ ...previous, [name]: event.target.value }))} />
        {errors[name] && <ul className="password-field-errors">{errors[name].map((error) => <li key={error}>{error}</li>)}</ul>}
      </div>
    </div>
  )

  return <section className="password-change-page">
    <nav className="password-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><span>Password change</span></nav>
    <h1>Change password</h1>
    <p className="password-intro">Please enter your old password, for security’s sake, and then enter your new password twice so we can verify you typed it in correctly.</p>
    {message && <div className="password-success" role="status">{message}</div>}
    {errors.__all__ && <div className="password-error" role="alert">{errors.__all__.map((error) => <p key={error}>{error}</p>)}</div>}
    <form className="password-change-form" onSubmit={(event) => void submit(event)}>
      {field('old_password', 'Old password', 'current-password')}
      <div className="password-field password-field-with-help">
        <label htmlFor="new_password1">New password: <span aria-hidden="true">*</span></label>
        <div className="password-input-column">
          <input id="new_password1" name="new_password1" type="password" autoComplete="new-password" required value={values.new_password1}
            onChange={(event) => setValues((previous) => ({ ...previous, new_password1: event.target.value }))} />
          {errors.new_password1 ? <ul className="password-field-errors">{errors.new_password1.map((error) => <li key={error}>{error}</li>)}</ul> : <ul className="password-help">{passwordHelp.map((help) => <li key={help}>{help}</li>)}</ul>}
        </div>
      </div>
      {field('new_password2', 'New password confirmation', 'new-password')}
      <footer><button type="submit" disabled={busy}>{busy ? 'Changing password…' : 'Change my password'}</button></footer>
    </form>
  </section>
}
