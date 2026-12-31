import { NavLink } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { canWork, displayName, ROLE_LABEL } from '../auth/roles'
import Brand from './Brand'

// Page frame for every signed-in page: sticky header with brand, staff navigation and the user.
export default function Layout({ children, wide = false }) {
  const { profile, role, signOut } = useAuth()
  const staff = role !== 'client'
  const name = displayName(profile) || 'Account'
  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-in">
          <Brand />
          {staff && (
            <nav className="topnav">
              <NavLink to="/admin">Overview</NavLink>
              {canWork(role) && <NavLink to="/report">New report</NavLink>}
              <NavLink to="/dashboard">Houses</NavLink>
              {role === 'admin' && <NavLink to="/approvals">Approvals</NavLink>}
              {role === 'admin' && <NavLink to="/visits">Visits</NavLink>}
              {role === 'admin' && <NavLink to="/team">Team</NavLink>}
              {role === 'admin' && <NavLink to="/billing">Billing</NavLink>}
            </nav>
          )}
          <div className="who">
            <span className="avatar" aria-hidden="true">{name[0]?.toUpperCase()}</span>
            <span className="who-text">
              <strong>{name}</strong>
              <small>{ROLE_LABEL[role] ?? 'Buyer'}</small>
            </span>
            <button className="secondary small" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </header>
      <main className={'page' + (wide ? ' wide' : '')}>{children}</main>
    </div>
  )
}
