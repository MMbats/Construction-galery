import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { isPaidUntil } from '../lib/subscription'
import { paystack } from '../lib/paystack'
import Layout from '../components/Layout'
import SmsSettings from '../components/SmsSettings'
import BuyerInvites from '../components/BuyerInvites'

const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const fmtTime = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const isPaid = (b) => isPaidUntil(b.status, b.paid_until)
const SLOTS = [[1, 'Week 1'], [2, 'Week 2'], [3, 'Week 3'], [4, 'Monthly summary']]

export default function Billing() {
  const [buyers, setBuyers] = useState(null)
  const [settings, setSettings] = useState(null)
  const [outbox, setOutbox] = useState([])
  const [monthCount, setMonthCount] = useState(0)
  const [plans, setPlans] = useState([])
  const [payments, setPayments] = useState([])
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()
    const [b, s, o, c, pl, pay] = await Promise.all([
      supabase.rpc('billing_list'),
      supabase.from('app_settings').select('*').eq('id', 1).single(),
      supabase.from('sms_outbox').select('id, phone, body, kind, status, error, cost, created_at, sent_at').order('created_at', { ascending: false }).limit(30),
      supabase.from('sms_outbox').select('id', { count: 'exact', head: true }).gte('created_at', monthStart),
      supabase.from('plans').select('code, paystack_plan_code, paystack_live').eq('active', true),
      supabase.from('payments').select('id, user_id, provider, amount_cents, currency, paid_at, is_test').order('paid_at', { ascending: false }).limit(20),
    ])
    const err = b.error || s.error || o.error || c.error || pl.error || pay.error
    if (err) return setError(err.message)
    setBuyers(b.data)
    setSettings(s.data)
    setOutbox(o.data)
    setMonthCount(c.count ?? 0)
    setPlans(pl.data)
    setPayments(pay.data)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function run(key, fn, okText) {
    setBusy(key)
    setError('')
    setMsg('')
    const { data, error } = await fn()
    setBusy('')
    if (error) return setError(error.message)
    setMsg(typeof okText === 'function' ? okText(data) : okText)
    await load()
  }

  const markPaid = (b, months) => {
    const what = months === 12 ? '1 year ($240)' : '1 month ($25)'
    if (!confirm(`Mark ${b.email} as paid for ${what}? Only do this after the money has arrived.`)) return
    run('pay' + b.id, () => supabase.rpc('admin_mark_paid', { p_user: b.id, p_months: months }), (end) => `${b.email} is paid until ${fmt(end)}.`)
  }
  const toggleSms = () =>
    run('switch', () => supabase.from('app_settings').update({ sms_enabled: !settings.sms_enabled }).eq('id', 1),
      settings.sms_enabled ? 'SMS turned OFF. Nothing new will be queued.' : 'SMS turned ON.')
  const queue = (slot, label) => {
    if (!confirm(`Queue the "${label}" SMS for every paid buyer who opted in now? Each buyer gets it once per month at most.`)) return
    run('q' + slot, () => supabase.rpc('admin_queue_sms', { slot }), (n) => `${n} SMS queued. They go out within 10 minutes (8am to 8pm only).`)
  }

  const connected = plans.length > 0 && plans.every((p) => p.paystack_plan_code)
  const testMode = connected && plans.some((p) => !p.paystack_live)
  const connect = () => {
    if (!confirm('Connect Paystack? Buyers will then see the card payment buttons.')) return
    run('connect', () => paystack('connect'), (d) => (d.live ? 'Card payments are open.' : 'Connected in TEST mode. No real money moves yet.'))
  }
  const emailOf = (id) => buyers?.find((b) => b.id === id)?.email ?? 'Former buyer'

  const paid = buyers?.filter(isPaid).length ?? 0
  const smsReady = buyers?.filter((b) => isPaid(b) && b.sms_opt_in && b.phone).length ?? 0

  return (
    <Layout>
      <div className="pagehead">
        <h1>Billing &amp; SMS</h1>
        <p className="muted">Who has paid for progress updates, and the SMS that go to them.</p>
      </div>
      {error && <p className="error">{error}</p>}
      {msg && <p className="ok">{msg}</p>}

      <div className="kpis">
        <div className="kpi"><strong>{paid}</strong><span>paid buyers</span></div>
        <div className="kpi"><strong>{smsReady}</strong><span>getting SMS</span></div>
        <div className="kpi"><strong>{monthCount}</strong><span>SMS this month{settings && ` (cap ${settings.sms_monthly_cap})`}</span></div>
      </div>

      <section className="card stack">
        <div className="bar">
          <h2>Card payments</h2>
          {(!connected || testMode) && (
            <button className={connected ? 'secondary' : ''} disabled={busy === 'connect'} onClick={connect}>
              {busy === 'connect' ? 'Connecting…' : connected ? 'Switch to live' : 'Connect Paystack'}
            </button>
          )}
        </div>
        <p className="muted small-text">
          {!connected && 'Not connected. Buyers do not see the card buttons yet.'}
          {testMode && 'TEST mode: only test cards work and no real money moves. Put the live key in Supabase first, then switch.'}
          {connected && !testMode && 'Open. Buyers can subscribe by card, and it renews by itself.'}
        </p>
        {payments.map((p) => (
          <p key={p.id} className="small-text">
            {fmt(p.paid_at)} · {emailOf(p.user_id)} · {p.currency} {p.amount_cents / 100}
            {p.provider === 'manual' ? ' · marked by admin' : ' · card'}{p.is_test && ' · TEST'}
          </p>
        ))}
      </section>

      <section className="card stack">
        <div className="bar">
          <h2>SMS sending</h2>
          {settings && (
            <button className={settings.sms_enabled ? 'secondary' : ''} disabled={busy === 'switch'} onClick={toggleSms}>
              {settings.sms_enabled ? 'Turn SMS off' : 'Turn SMS on'}
            </button>
          )}
        </div>
        <p className="muted small-text">
          {settings?.sms_enabled ? 'ON: ' : 'OFF: nothing is queued while off. '}
          Weekly alerts go out on the 7th, 14th and 21st, the monthly summary on the 28th, at 10am Nairobi time.
          Only paid buyers who ticked "send me SMS" get them.
        </p>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className="secondary small" disabled={busy === 'test'} onClick={() => run('test', () => supabase.rpc('admin_test_sms'), 'Test SMS queued to your phone.')}>
            Send me a test SMS
          </button>
          {SLOTS.map(([slot, label]) => (
            <button key={slot} className="secondary small" disabled={!settings?.sms_enabled || busy === 'q' + slot} onClick={() => queue(slot, label)}>
              Queue {label.toLowerCase()} now
            </button>
          ))}
        </div>
      </section>

      <SmsSettings showSubscription={false} />

      <BuyerInvites onChanged={load} />

      <h2>Buyers</h2>
      {buyers === null && !error && <p className="muted">Loading…</p>}
      {buyers?.length === 0 && <div className="card"><p className="muted">No buyer accounts yet.</p></div>}
      {buyers?.map((b) => (
        <article key={b.id} className="card">
          <div className="bar">
            <div>
              <strong>{b.full_name && !b.full_name.includes('@') ? b.full_name : b.email}</strong>
              <p className="muted small-text">{b.email}{b.houses.length > 0 && ` · ${b.houses.join(', ')}`}</p>
            </div>
            <span className="chip-type">{isPaid(b) ? `Paid until ${fmt(b.paid_until)}` : 'Not paid'}</span>
          </div>
          <p className="muted small-text">
            SMS: {b.phone ? (b.sms_opt_in ? `on (${b.phone})` : `off (${b.phone})`) : 'no phone number'}
          </p>
          <div className="row">
            <button className="secondary small" disabled={busy === 'pay' + b.id} onClick={() => markPaid(b, 1)}>Paid 1 month</button>
            <button className="secondary small" disabled={busy === 'pay' + b.id} onClick={() => markPaid(b, 12)}>Paid 1 year</button>
          </div>
        </article>
      ))}

      <h2>Recent SMS</h2>
      {outbox.length === 0 && <div className="card"><p className="muted">No SMS yet.</p></div>}
      {outbox.map((m) => (
        <article key={m.id} className="card">
          <div className="bar">
            <span className="muted small-text">{m.phone} · {m.kind} · {fmtTime(m.created_at)}</span>
            <span className="chip-type">{m.status}{m.cost ? ` · ${m.cost}` : ''}</span>
          </div>
          <p className="small-text">{m.body}</p>
          {m.error && <p className="error small-text">{m.error}</p>}
        </article>
      ))}
    </Layout>
  )
}
