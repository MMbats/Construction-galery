import { Navigate } from 'react-router-dom'
import { useAuth } from './AuthProvider'
import { homeFor } from './roles'


// Wrap a page: must be signed in, and (optionally) have one of `roles`.
export default function ProtectedRoute({ roles, children }) {
  const { session, role, loading } = useAuth()
  if (loading) return <p className="center muted">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (roles && !roles.includes(role)) return <Navigate to={homeFor(role)} replace />
  return children
}
