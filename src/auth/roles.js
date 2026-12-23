// Where each role lands after login.
export const homeFor = (role) => (role === 'client' ? '/dashboard' : '/admin')

export const ROLE_LABEL = { admin: 'Admin', site_team: 'Site team', developer: 'Developer', client: 'Buyer' }
// Can this role write site reports and work on houses? (developers only view)
export const canWork = (role) => role === 'admin' || role === 'site_team'

// Profiles created at sign-up default their name to the email: show just the part before the @.
export const displayName = (p) => (p?.full_name?.includes('@') ? p.full_name.split('@')[0] : (p?.full_name ?? ''))
