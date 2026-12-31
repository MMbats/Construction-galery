import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Brand from '../components/Brand'
import { useAuth } from '../auth/AuthProvider'
import { homeFor } from '../auth/roles'

export default function Login() {
  const { session, role, signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (session && role) return <Navigate to={homeFor(role)} replace />

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await signIn(email, password)
    if (error) setError(error.message)
    setBusy(false)
  }

  return (
    <main className="auth">
      <div className="authcard">
        <Brand />
      <h1>Site Progress</h1>
      <form onSubmit={onSubmit} className="stack">
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="muted"><Link to="/forgot-password">Forgot your password?</Link></p>
      <p className="muted">House owner? <Link to="/signup">Create an account</Link></p>
      <p className="muted"><Link to="/projects">See our projects</Link></p>
      </div>
    </main>
  )
}
