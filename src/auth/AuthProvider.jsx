import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = still loading
  const [profile, setProfile] = useState(null)
  const [recovering, setRecovering] = useState(false) // came from a password reset email
  const [failed, setFailed] = useState(false) // the profile could not be loaded, e.g. no internet

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    supabase
      .from('profiles')
      .select('id, full_name, role')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => {
        if (cancelled) return
        setProfile(data)
        setFailed(!!error)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  const currentProfile = profile?.id === userId ? profile : null // ignore a stale user's profile
  const value = {
    session,
    recovering,
    profile: currentProfile,
    role: currentProfile?.role ?? null,
    // loading until we know the session, and (if signed in) the profile
    loading: session === undefined || (!!session && !currentProfile),
    signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
    signUp: (email, password, fullName, houseCode) =>
      // emailRedirectTo: the confirm link brings you back to the site you signed up on
      // (localhost while testing, the live site otherwise). Supabase must list it under Redirect URLs.
      supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName, ...(houseCode && { house_code: houseCode }) }, emailRedirectTo: window.location.origin },
      }),
    sendReset: (email) => supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` }),
    setNewPassword: async (password) => {
      const res = await supabase.auth.updateUser({ password })
      if (!res.error) setRecovering(false)
      return res
    },
    signOut: () => supabase.auth.signOut(),
  }
  if (failed && session && !currentProfile)
    return (
      <div className="center">
        <p>We could not load your account. Check your internet connection.</p>
        <button onClick={() => window.location.reload()}>Try again</button>
      </div>
    )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
