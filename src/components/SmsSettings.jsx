import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { isPaidUntil } from '../lib/subscription'

// Ticking saves the number and turns SMS on. Unticking turns it off and shows the number again.
export default function SmsSettings({ showSubscription = true }) {
  const { session } = useAuth()
  const me = session.user.id
  const [phone, setPhone] = useState('')
  const [on, setOn] = useState(null) // what the database has, null = loading
  const [paid, setPaid] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('profiles').select('phone, sms_opt_in').eq('id', me).single().then(({ data, error }) => {
      if (error) return setError(error.message)
      setPhone(data.phone ?? '')
      setOn(data.sms_opt_in && !!data.phone)
    })
    if (!showSubscription) return
    supabase.from('subscriptions').select('status, current_period_end').eq('user_id', me)
      .order('current_period_end', { ascending: false }).limit(1).maybeSingle()
      .then(({ data, error }) => { if (!error) setPaid(!!data && isPaidUntil(data.status, data.current_period_end)) })
  }, [me, showSubscription])

  async function toggle() {
    const next = !on
    setError('')
    if (next && !phone.trim()) return setError('Enter your phone number first.')
    setBusy(true)
    const { error } = await supabase.rpc('set_my_sms', { p_phone: phone, p_opt_in: next })
    setBusy(false)
    if (error) return setError(error.message)
    setOn(next)
  }

  return (
    <section className="card stack">
      <h3>SMS updates</h3>
      {on === false && (
        <label>
          Phone number
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678 or +44 7700 900123" autoComplete="tel" />
        </label>
      )}
      {on !== null && (
        <label className="check">
          <input type="checkbox" checked={on} disabled={busy} onChange={toggle} />
          Send me weekly SMS updates and a monthly summary
        </label>
      )}
      {on && <p className="ok">Saved{!paid && '. Messages start when your subscription is active'}.</p>}
      {error && <p className="error">{error}</p>}
    </section>
  )
}
