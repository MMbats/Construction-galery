import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'
import { homeFor } from './roles'


// Wrap a page: must be signed in, and (optionally) have one of `roles`.
export default function ProtectedRoute({ roles, children }) {
  const { session, role, loading } = useAuth()
  const { pathname } = useLocation()
  if (loading) return <p className="center muted">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (roles && !roles.includes(role)) {
    // Sending you "home" when home is this same page would loop forever (a blank page).
    if (homeFor(role) === pathname) return <p className="center muted">Your account has no access to this page. Ask the admin.</p>
    return <Navigate to={homeFor(role)} replace />
  }
  return children
}
