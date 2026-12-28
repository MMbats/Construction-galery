import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = still loading
  const [profile, setProfile] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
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
      .then(({ data }) => {
        if (!cancelled) setProfile(data)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  const currentProfile = profile?.id === userId ? profile : null // ignore a stale user's profile
  const value = {
    session,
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
    signOut: () => supabase.auth.signOut(),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
