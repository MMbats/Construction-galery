import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { homeFor } from '../auth/roles'

export default function Signup() {
  const { session, role, signUp } = useAuth()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  if (session && role) return <Navigate to={homeFor(role)} replace />

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { data, error } = await signUp(email, password, fullName.trim())
    if (error) setError(error.message)
    else if (!data.session) setNotice('Check your email to confirm your account, then sign in.')
    setBusy(false)
  }

  return (
    <main className="page narrow">
      <h1>Create your account</h1>
      <p className="muted">View the progress of your house. You will need the house code you were given.</p>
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
    </main>
  )
}
