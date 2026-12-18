import { useAuth } from '../auth/AuthProvider'

// Placeholder: step 3 builds the real mobile report form here.
export default function Report() {
  const { profile, signOut } = useAuth()
  return (
    <main className="page">
      <h1>New daily report</h1>
      <p className="muted">Signed in as {profile.full_name} ({profile.role}). Form coming next.</p>
      <button className="secondary" onClick={signOut}>Sign out</button>
    </main>
  )
}
