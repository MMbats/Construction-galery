// Where each role lands after login.
export const homeFor = (role) => (role === 'client' ? '/dashboard' : '/admin')

// Profiles created at sign-up default their name to the email: show just the part before the @.
export const displayName = (p) => (p?.full_name?.includes('@') ? p.full_name.split('@')[0] : (p?.full_name ?? ''))
