// Card payments. Buyers call it signed in (start, confirm, cancel), admins once (connect),
// and Paystack calls it with a signed webhook.
// Secrets: PAYSTACK_SECRET_KEY, PAYSTACK_WEBHOOK_SECRET (optional, for the newer signature)

import { createClient } from 'jsr:@supabase/supabase-js@2'

const KEY = Deno.env.get('PAYSTACK_SECRET_KEY') ?? ''
const WEBHOOK_SECRET = Deno.env.get('PAYSTACK_WEBHOOK_SECRET') ?? ''
const API = 'https://api.paystack.co'
const LIVE = KEY.startsWith('sk_live_')

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

// an error the buyer may read
class Problem extends Error {}

async function paystack(path: string, body?: unknown) {
  const res = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const out = await res.json().catch(() => null)
  if (!res.ok || !out?.status) throw new Error(`Paystack ${path.split('?')[0]}: ${res.status} ${out?.message ?? ''}`)
  return out.data
}

async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await db.rpc(name, args)
  // P0001 = a "raise exception" we wrote ourselves, safe to show
  if (error) throw error.code === 'P0001' ? new Problem(error.message) : new Error(error.message)
  return data
}

const planCode = (d: any) => d.plan_object?.plan_code ?? d.plan?.plan_code ?? (typeof d.plan === 'string' ? d.plan : null)

async function stopSubscription(code: string) {
  const s = await paystack(`/subscription/${encodeURIComponent(code)}`)
  if (s.status === 'active' || s.status === 'attention') await paystack('/subscription/disable', { code, token: s.email_token })
}

// Never trust the webhook or the browser about money: ask Paystack, then record
async function settle(reference: string) {
  const t = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`)
  if (t.status !== 'success') return { result: t.status }
  const out = await rpc('paystack_record', {
    p_ref: t.reference, p_amount: Number(t.amount), p_currency: t.currency, p_customer: t.customer?.customer_code ?? null,
    p_plan_code: planCode(t), p_fee: t.fees ?? null, p_paid_at: t.paid_at ?? null, p_test: t.domain === 'test',
  })
  if (out.result === 'unknown' || out.result === 'wrong_amount') console.error('payment not recorded', t.reference, out.result)
  if (out.stop) await stopSubscription(out.stop).catch((e) => console.error('old subscription still running', out.stop, String(e)))
  return out
}

// ---------- webhook ----------
const enc = new TextEncoder()

async function hmac(secret: string, parts: Uint8Array[]) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign'])
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) { all.set(p, at); at += p.length }
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, all)), (b) => b.toString(16).padStart(2, '0')).join('')
}

// compares every character, so the time taken gives nothing away
function same(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function signed(req: Request, raw: Uint8Array) {
  if (!WEBHOOK_SECRET) return same(await hmac(KEY, [raw]), req.headers.get('x-paystack-signature') ?? '')
  const fields = (req.headers.get('paystack-signature') ?? '').split(',').map((x) => x.trim())
  const t = fields.find((x) => x.startsWith('t='))?.slice(2) ?? ''
  if (!/^\d+$/.test(t) || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false // stops replays
  const want = await hmac(WEBHOOK_SECRET, [enc.encode(t + '.'), raw])
  return fields.some((x) => x.startsWith('v1=') && same(want, x.slice(x.indexOf(':') + 1)))
}

async function webhook(req: Request) {
  const raw = new Uint8Array(await req.arrayBuffer())
  if (!(await signed(req, raw))) return json({ error: 'bad signature' }, 401)
  const { event, data } = JSON.parse(new TextDecoder().decode(raw))
  const code = data?.subscription?.subscription_code ?? data?.subscription_code ?? null

  if (event === 'charge.success') await settle(data.reference)
  else if (event === 'subscription.create')
    await rpc('paystack_sub_event', { p_code: code, p_status: 'active', p_customer: data.customer?.customer_code, p_email: data.customer?.email })
  else if (event === 'subscription.not_renew' || event === 'subscription.disable')
    await rpc('paystack_sub_event', { p_code: code, p_status: 'cancelled' })
  else if (event === 'invoice.payment_failed') await rpc('paystack_sub_event', { p_code: code, p_status: 'past_due' })
  return json({ ok: true })
}

// ---------- app ----------
async function connect() {
  const { data: plans, error } = await db.from('plans').select('*').eq('active', true)
  if (error) throw new Error(error.message)
  for (const p of plans) {
    if (p.paystack_plan_code && p.paystack_live === LIVE) continue
    const made = await paystack('/plan', { name: p.name, interval: p.interval, amount: p.price_cents, currency: p.currency })
    const { error } = await db.from('plans').update({ paystack_plan_code: made.plan_code, paystack_live: LIVE }).eq('id', p.id)
    if (error) throw new Error(error.message)
  }
  return { live: LIVE }
}

async function start(user: { id: string; email?: string }, plan: string, origin: string | null) {
  const { data: cfg } = await db.from('app_settings').select('site_url').eq('id', 1).single()
  const site = origin === 'http://localhost:5173' ? origin : cfg!.site_url
  const c = await rpc('paystack_start', { p_user: user.id, p_plan: plan })
  const t = await paystack('/transaction/initialize', {
    email: user.email, amount: c.amount, currency: c.currency, plan: c.plan, reference: c.reference,
    channels: ['card', 'google_pay'], callback_url: `${site}/dashboard`,
  })
  return { url: t.authorization_url }
}

async function confirm(userId: string, reference: string) {
  const { data } = await db.from('checkouts').select('reference').eq('reference', reference).eq('user_id', userId).maybeSingle()
  if (!data) throw new Problem('We could not find that payment')
  const { result } = await settle(reference)
  return { paid: result === 'recorded' || result === 'already', result }
}

async function cancel(userId: string) {
  const { data: s } = await db.from('subscriptions').select('id, status, paystack_subscription_code').eq('user_id', userId)
    .order('current_period_end', { ascending: false }).limit(1).maybeSingle()
  if (!s || s.status === 'cancelled') throw new Problem('There is no subscription to cancel')
  if (!s.paystack_subscription_code) throw new Problem('Your subscription is still being set up. Try again in a few minutes, or ask Nextage for help')
  await stopSubscription(s.paystack_subscription_code)
  await rpc('paystack_sub_event', { p_code: s.paystack_subscription_code, p_status: 'cancelled' })
  return { cancelled: true }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'not allowed' }, 405)
  if (!KEY) return json({ error: 'Card payments are not open yet' }, 503)
  try {
    if (req.headers.has('paystack-signature') || req.headers.has('x-paystack-signature')) return await webhook(req)

    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '')
    const { data: { user } } = await db.auth.getUser(token)
    if (!user) return json({ error: 'Please sign in again' }, 401)
    const { action, plan, reference } = await req.json()

    if (action === 'start') return json(await start(user, String(plan), req.headers.get('origin')))
    if (action === 'confirm') return json(await confirm(user.id, String(reference)))
    if (action === 'cancel') return json(await cancel(user.id))
    if (action === 'connect') {
      const { data: p } = await db.from('profiles').select('role').eq('id', user.id).single()
      if (p?.role !== 'admin') return json({ error: 'Admins only' }, 403)
      return json(await connect())
    }
    return json({ error: 'unknown action' }, 400)
  } catch (e) {
    if (e instanceof Problem) return json({ error: e.message }, 400)
    console.error(String(e))
    return json({ error: 'Something went wrong with the payment service. Please try again' }, 500)
  }
})
