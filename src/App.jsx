import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthProvider'
import ProtectedRoute from './auth/ProtectedRoute'
import { homeFor } from './auth/roles'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Admin from './pages/Admin'
import Report from './pages/Report'
import Dashboard from './pages/Dashboard'
import Feed from './pages/Feed'
import Team from './pages/Team'
import Approvals from './pages/Approvals'
import Billing from './pages/Billing'
import Visits from './pages/Visits'
import Projects from './pages/Projects'
import ElimiMeadows from './pages/ElimiMeadows'

const DevHouse = import.meta.env.DEV ? lazy(() => import('./pages/DevHouse')) : null

function Home() {
  const { session, role, loading } = useAuth()
  if (loading) return <p className="center muted">Loading…</p>
  return <Navigate to={session ? homeFor(role) : '/login'} replace />
}

export default function App() {
  const { recovering } = useAuth()
  if (recovering) return <ResetPassword />
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      {DevHouse && <Route path="/dev/house" element={<Suspense fallback={null}><DevHouse /></Suspense>} />}
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/projects" element={<Projects />} />
      <Route path="/projects/elimi-meadows" element={<ElimiMeadows />} />
      <Route path="/feed" element={<Feed />} />
      <Route path="/admin" element={<ProtectedRoute roles={['admin', 'site_team', 'developer']}><Admin /></ProtectedRoute>} />
      <Route path="/visits" element={<ProtectedRoute roles={['admin']}><Visits /></ProtectedRoute>} />
      <Route path="/team" element={<ProtectedRoute roles={['admin']}><Team /></ProtectedRoute>} />
      <Route path="/approvals" element={<ProtectedRoute roles={['admin']}><Approvals /></ProtectedRoute>} />
      <Route path="/billing" element={<ProtectedRoute roles={['admin']}><Billing /></ProtectedRoute>} />
      <Route path="/report" element={<ProtectedRoute roles={['admin', 'site_team']}><Report /></ProtectedRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute roles={['client', 'admin', 'site_team', 'developer']}><Dashboard /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
