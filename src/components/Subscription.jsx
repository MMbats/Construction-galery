import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { paystack } from '../lib/paystack'
import { canPayAgain, isPaidUntil, payAgainFrom } from '../lib/subscription'

const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const money = (p) => (p.currency === 'USD' ? '$' : p.currency + ' ') + p.price_cents / 100
const LABEL = { monthly: 'a month', annually: 'a year' }

// The buyer's subscription: pay by card, see until when it is paid, cancel.
export default function Subscription({ onChange }) {
  const { session } = useAuth()
  const me = session.user.id
  const [params, setParams] = useSearchParams()
  const reference = params.get('reference')
  const [plans, setPlans] = useState([])
  const [sub, setSub] = useState(undefined) // undefined = loading, null = never paid
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const [p, s] = await Promise.all([
      supabase.from('plans').select('code, price_cents, currency, interval').eq('active', true).not('paystack_plan_code', 'is', null).order('price_cents'),
      supabase.from('subscriptions').select('status, current_period_end, paystack_subscription_code').eq('user_id', me)
        .order('current_period_end', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (p.error || s.error) return setError((p.error || s.error).message)
    setPlans(p.data)
    setSub(s.data)
  }, [me])

  useEffect(() => { load() }, [load])

  // back from Paystack: /dashboard?reference=...
  useEffect(() => {
    if (!reference) return
    let gone = false
    paystack('confirm', { reference }).then(async ({ data, error }) => {
      if (gone) return
      if (error) setError(error.message)
      else if (data.paid) setNotice('Payment received. Thank you.')
      else if (data.result === 'failed' || data.result === 'abandoned') setError('The payment did not go through. Please try again.')
      else setError('We could not confirm your payment yet. If money left your account, do not pay again. Ask Nextage for help.')
      await load()
      onChange?.()
      setParams((p) => { p.delete('reference'); p.delete('trxref'); return p }, { replace: true })
    })
    return () => { gone = true }
  }, [reference, load, onChange, setParams])

  async function pay(plan) {
    setBusy(plan)
    setError('')
    setNotice('')
    const { data, error } = await paystack('start', { plan })
    if (data) return window.location.assign(data.url)
    setBusy('')
    setError(error.message)
  }

  async function cancel() {
    if (!confirm(`Cancel your subscription? You keep your updates until ${fmt(sub.current_period_end)}. There is no refund for the current period.`)) return
    setBusy('cancel')
    setError('')
    setNotice('')
    const { error } = await paystack('cancel')
    setBusy('')
    if (error) return setError(error.message)
    await load()
  }

  const paid = !!sub && isPaidUntil(sub.status, sub.current_period_end)
  const renews = paid && sub.status === 'active' && !!sub.paystack_subscription_code
  const canPay = plans.length > 0 && (!paid || sub.status === 'past_due' || (sub.status === 'cancelled' && canPayAgain(sub.current_period_end)))
  if (sub === undefined && !error && !reference) return null
  if (!paid && !canPay && !error && !notice && !reference) return null

  return (
    <section className="card stack">
      <h3>Subscription</h3>
      {reference && <p className="muted">Checking your payment…</p>}
      {notice && <p className="ok">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {paid && <p>{renews ? 'Renews on' : 'Paid until'} <strong>{fmt(sub.current_period_end)}</strong>.</p>}
      {paid && sub.status === 'cancelled' && !canPay && <p className="muted">Cancelled. Your card will not be charged. You can subscribe again from {fmt(payAgainFrom(sub.current_period_end))}.</p>}
      {sub?.status === 'past_due' && <p className="error">Your last card payment did not go through. Subscribe again to keep your updates.</p>}
      {!reference && canPay && (
        <>
          {!paid && <p>Get SMS updates about your house. One subscription covers all your houses.</p>}
          <div className="row">
            {plans.map((p) => (
              <button key={p.code} className={p.interval === 'annually' ? 'secondary' : ''} disabled={!!busy} onClick={() => pay(p.code)}>
                {busy === p.code ? 'Opening…' : `${money(p)} ${LABEL[p.interval]}`}
              </button>
            ))}
          </div>
          <p className="muted small-text">Paid by card or Google Pay, through Paystack. It renews by itself. Cancel anytime, with no refund for the current period.</p>
        </>
      )}
      {renews && <button className="secondary small" disabled={!!busy} onClick={cancel}>{busy === 'cancel' ? 'Cancelling…' : 'Cancel subscription'}</button>}
    </section>
  )
}
