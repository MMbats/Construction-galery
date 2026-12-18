import { useAuth } from '../auth/AuthProvider'

// Placeholder: step 4 builds the client stage + timeline here.
export default function Dashboard() {
  const { profile, signOut } = useAuth()
  return (
    <main className="page">
      <h1>Your house</h1>
      <p className="muted">Signed in as {profile.full_name}. Timeline coming soon.</p>
      <button className="secondary" onClick={signOut}>Sign out</button>
    </main>
  )
}
