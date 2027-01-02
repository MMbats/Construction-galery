// Sends queued sms_outbox rows via Africa's Talking. Called by pg_cron every 10 min.
// Secrets: AT_USERNAME ('sandbox' for testing), AT_API_KEY, AT_SENDER_ID (optional)

import { createClient } from 'jsr:@supabase/supabase-js@2'

// trim: a space or new line pasted with a secret would break the sign-in
const secret = (name: string) => (Deno.env.get(name) ?? '').trim()
const AT_USERNAME = secret('AT_USERNAME')
const AT_API_KEY = secret('AT_API_KEY')
const AT_SENDER_ID = secret('AT_SENDER_ID')
const SANDBOX = AT_USERNAME.toLowerCase() === 'sandbox'
const AT_URL =
  SANDBOX
    ? 'https://api.sandbox.africastalking.com/version1/messaging'
    : 'https://api.africastalking.com/version1/messaging'

// 100 processed, 101 sent, 102 queued
const ACCEPTED = new Set([100, 101, 102])
// don't retry: bad sender id, bad number, blacklisted
const PERMANENT = new Set([402, 403, 406])
const MAX_ATTEMPTS = 3

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
  // the timer's secret lives in the database vault (0024)
  const given = req.headers.get('x-cron-secret')
  const { data: ok } = given ? await db.rpc('check_cron_secret', { p_secret: given }) : { data: false }
  if (ok !== true) return json({ error: 'unauthorized' }, 401)
  if (!AT_USERNAME || !AT_API_KEY) return json({ error: 'Africa\'s Talking secrets not set' }, 500)

  // only 8am-8pm Nairobi (UTC+3)
  const hour = (new Date().getUTCHours() + 3) % 24
  if (hour < 8 || hour >= 20) return json({ skipped: 'quiet hours' })

  const { data: rows, error } = await db.rpc('claim_sms_batch', { max_rows: 50 })
  if (error) return json({ error: error.message }, 500)

  let sent = 0
  let failed = 0
  for (const r of rows ?? []) {
    const form = new URLSearchParams({ username: SANDBOX ? 'sandbox' : AT_USERNAME, to: r.phone, message: r.body })
    if (AT_SENDER_ID) form.set('from', AT_SENDER_ID)
    let code = 0
    let reason = ''
    let rec: { statusCode?: number; status?: string; messageId?: string; cost?: string } | undefined
    try {
      const res = await fetch(AT_URL, {
        method: 'POST',
        headers: { apiKey: AT_API_KEY, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
      })
      const out = await res.json().catch(() => null)
      rec = out?.SMSMessageData?.Recipients?.[0]
      code = rec?.statusCode ?? res.status
      reason = rec?.status ?? out?.SMSMessageData?.Message ?? (res.status === 401 ? `Africa's Talking refused the ${SANDBOX ? 'sandbox' : 'live'} username or key` : `HTTP ${res.status}`)
    } catch (e) {
      reason = String(e)
    }

    if (ACCEPTED.has(code)) {
      sent++
      await db.from('sms_outbox').update({
        status: 'sent', sent_at: new Date().toISOString(), provider_message_id: rec?.messageId ?? null, cost: rec?.cost ?? null, error: null,
      }).eq('id', r.id)
    } else {
      failed++
      const giveUp = PERMANENT.has(code) || r.attempts >= MAX_ATTEMPTS
      // backoff: 20 min, then 40
      const retryAt = new Date(Date.now() + 2 ** r.attempts * 10 * 60_000).toISOString()
      await db.from('sms_outbox').update({
        status: giveUp ? 'failed' : 'queued', next_attempt_at: retryAt, error: reason.slice(0, 300),
      }).eq('id', r.id)
    }
  }
  return json({ claimed: rows?.length ?? 0, sent, failed })
})
