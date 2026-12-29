import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Brand from '../components/Brand'
import { useAuth } from '../auth/AuthProvider'

// Opened from the link in the reset email, which signs the person in.
export default function ResetPassword() {
  const { session, loading, setNewPassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    if (password !== again) return setError('The two passwords are not the same.')
    setBusy(true)
    setError('')
    const { error } = await setNewPassword(password)
    setBusy(false)
    if (error) return setError(error.message)
    navigate('/', { replace: true })
  }

  if (loading) return <p className="center muted">Loading…</p>
  return (
    <main className="auth">
      <div className="authcard">
        <Brand />
        <h1>Choose a new password</h1>
        {!session ? (
          <p className="muted">This link has expired or was already used. <Link to="/forgot-password">Send a new one</Link></p>
        ) : (
          <form onSubmit={onSubmit} className="stack">
            <label>
              New password (at least 6 characters)
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={6} required />
            </label>
            <label>
              New password again
              <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" minLength={6} required />
            </label>
            {error && <p className="error">{error}</p>}
            <button disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
          </form>
        )}
      </div>
    </main>
  )
}
