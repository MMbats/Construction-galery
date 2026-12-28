import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import Brand from '../components/Brand'
import { useAuth } from '../auth/AuthProvider'
import { homeFor } from '../auth/roles'

export default function Signup() {
  const { session, role, signUp, signOut } = useAuth()
  const [params] = useSearchParams()
  const code = params.get('code')?.trim().slice(0, 12) ?? ''
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState(false)

  // Just created an account: go straight to the dashboard.
  if (created && session && role) return <Navigate to={homeFor(role)} replace />

  if (session && role === 'client' && code) return <Navigate to={`/dashboard?code=${encodeURIComponent(code)}`} replace />

  // Already signed in (e.g. the admin testing): explain instead of silently bouncing away.
  if (session && role)
    return (
      <main className="auth">
      <div className="authcard">
        <Brand />
        <h1>You are already signed in</h1>
        <p className="muted">Sign out first to create a different account.</p>
        <div className="stack">
          <button onClick={signOut}>Sign out</button>
          <Link to={homeFor(role)}>Back to the app</Link>
        </div>
        </div>
    </main>
    )

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { data, error } = await signUp(email, password, fullName.trim(), code)
    if (error) setError(error.message)
    else if (data.session) setCreated(true)
    else setNotice('Check your email to confirm your account, then sign in.')
    setBusy(false)
  }

  return (
    <main className="auth">
      <div className="authcard">
        <Brand />
      <h1>Create your account</h1>
      <p className="muted">
        {code
          ? `Confirm your email from your inbox, then sign in to add your house with code ${code}.`
          : 'Use the exact email Nextage invited, then confirm it from your inbox. Have a house code instead? You can enter it after signing in.'}
      </p>
      <form onSubmit={onSubmit} className="stack">
        <label>
          Full name
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required />
        </label>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label>
          Password (at least 6 characters)
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={6} required />
        </label>
        {error && <p className="error">{error}</p>}
        {notice && <p>{notice}</p>}
        <button disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      </form>
      <p className="muted">Already have an account? <Link to="/login">Sign in</Link></p>
      </div>
    </main>
  )
}
