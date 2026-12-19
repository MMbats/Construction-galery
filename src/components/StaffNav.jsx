import { NavLink } from 'react-router-dom'

// Navigation shared by the staff pages (admin and site team).
export default function StaffNav() {
  return (
    <nav className="staffnav">
      <NavLink to="/admin">Overview</NavLink>
      <NavLink to="/report">New report</NavLink>
      <NavLink to="/dashboard">House view</NavLink>
    </nav>
  )
}
