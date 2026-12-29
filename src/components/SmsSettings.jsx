import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { isPaidUntil } from '../lib/subscription'

const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export default function SmsSettings({ showSubscription = true }) {
  const { session } = useAuth()
  const me = session.user.id
  const [phone, setPhone] = useState('')
  const [optIn, setOptIn] = useState(false)
  const [sub, setSub] = useState(undefined) // undefined = loading, null = none
  const [plans, setPlans] = useState([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [smsOn, setSmsOn] = useState(false) // what the database has, not what is typed in the form
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    supabase.from('profiles').select('phone, sms_opt_in').eq('id', me).single().then(({ data }) => {
      if (!data) return
      setPhone(data.phone ?? '')
      setOptIn(data.sms_opt_in)
      setSmsOn(data.sms_opt_in && !!data.phone)
    })
    if (!showSubscription) return
    supabase.from('subscriptions').select('status, current_period_end').eq('user_id', me)
      .order('current_period_end', { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => setSub(data ?? null))
    supabase.from('plans').select('code, price_cents, currency').then(({ data }) => setPlans(data ?? []))
  }, [me, showSubscription])

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMsg('')
    const { error } = await supabase.rpc('set_my_sms', { p_phone: phone, p_opt_in: optIn })
    setBusy(false)
    if (error) return setError(error.message)
    setSmsOn(optIn && !!phone.trim())
    setEditing(false)
    setMsg(optIn && phone.trim() ? 'Saved. You will get SMS updates.' : 'Saved. You will not get SMS updates.')
  }

  const active = sub && isPaidUntil(sub.status, sub.current_period_end)
  const money = (p, months = 1) => `${p.currency === 'USD' ? '$' : 'KES '}${(p.price_cents / 100 / months).toLocaleString()}`
  const monthly = plans.find((p) => p.code === 'monthly')
  const annual = plans.find((p) => p.code === 'annual')

  return (
    <section className="card stack">
      <h3>SMS updates</h3>
      {showSubscription && sub !== undefined && (
        active ? (
          <p className="ok">Subscription active until {fmt(sub.current_period_end)}.</p>
        ) : (
          <p className="muted">
            SMS updates come with the progress subscription{monthly && `: ${money(monthly)} a month`}{annual && `, or ${money(annual, 12)} a month paid yearly (${money(annual)})`}.
            Card payment is coming soon; until then, Nextage can activate it for you after payment.
          </p>
        )
      )}
      {smsOn && !editing ? (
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
