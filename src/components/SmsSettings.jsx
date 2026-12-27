import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'

const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

// Phone number + SMS consent, and (for buyers) the subscription status.
// Saved through set_my_sms(), which only touches phone/consent: nobody can change their role from here.
export default function SmsSettings({ showSubscription = true }) {
  const { session } = useAuth()
  const me = session.user.id
  const [phone, setPhone] = useState('')
  const [optIn, setOptIn] = useState(false)
  const [sub, setSub] = useState(undefined) // undefined = loading, null = none
  const [plan, setPlan] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false) // true when the stored settings are what's shown
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    supabase.from('profiles').select('phone, sms_opt_in').eq('id', me).single().then(({ data }) => {
      if (!data) return
      setPhone(data.phone ?? '')
      setOptIn(data.sms_opt_in)
      setSaved(true)
    })
    if (!showSubscription) return
    supabase.from('subscriptions').select('status, current_period_end').eq('user_id', me)
      .order('current_period_end', { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => setSub(data ?? null))
    supabase.from('plans').select('name, price_cents, currency').eq('code', 'monthly').maybeSingle()
      .then(({ data }) => setPlan(data))
  }, [me, showSubscription])

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMsg('')
    const { error } = await supabase.rpc('set_my_sms', { p_phone: phone, p_opt_in: optIn })
    setBusy(false)
    if (error) return setError(error.message)
    setSaved(true)
    setEditing(false)
    setMsg(optIn && phone ? 'Saved. You will get SMS updates.' : 'Saved. You will not get SMS updates.')
  }

  const active = sub && ['active', 'past_due'].includes(sub.status) && new Date(sub.current_period_end) > new Date()
  const price = plan && `${plan.currency === 'USD' ? '$' : 'KES '}${(plan.price_cents / 100).toLocaleString()}`

  return (
    <section className="card stack">
      <h3>SMS updates</h3>
      {showSubscription && sub !== undefined && (
        active ? (
          <p className="ok">Subscription active until {fmt(sub.current_period_end)}.</p>
        ) : (
          <p className="muted">
            SMS updates come with the progress subscription{price && ` (${price} a month)`}.
            Card payment is coming soon; until then, Nextage can activate it for you after payment.
          </p>
        )
      )}
      {saved && optIn && phone && !editing ? (
        <div className="bar">
          <span className="ok">SMS updates on · {phone}</span>
          <button className="secondary small" onClick={() => setEditing(true)}>Change</button>
        </div>
      ) : (
      <form onSubmit={save} className="stack">
        <label>
          Phone number
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678 or +44 7700 900123" autoComplete="tel" />
        </label>
        <label className="check">
          <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} />
          Send me weekly SMS updates and a monthly summary. I can turn this off any time.
        </label>
        {error && <p className="error">{error}</p>}
        {msg && <p className="ok">{msg}</p>}
        <button disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </form>
      )}
    </section>
  )
}
