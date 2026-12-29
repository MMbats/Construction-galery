import { useState } from 'react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand'
import { useAuth } from '../auth/AuthProvider'

export default function ForgotPassword() {
  const { sendReset } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await sendReset(email)
    setBusy(false)
    if (error) return setError(error.message)
    setSent(true)
  }

  return (
    <main className="auth">
      <div className="authcard">
        <Brand />
        <h1>Forgot your password?</h1>
        {sent ? (
          // same answer either way, so nobody can use this page to find out who has an account
          <p className="ok">If {email} has an account, a link is on its way. Check your inbox and spam folder.</p>
        ) : (
          <form onSubmit={onSubmit} className="stack">
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </label>
            {error && <p className="error">{error}</p>}
            <button disabled={busy}>{busy ? 'Sending…' : 'Send me a link'}</button>
          </form>
        )}
        <p className="muted"><Link to="/login">Back to sign in</Link></p>
      </div>
    </main>
  )
}
