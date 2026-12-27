// sms-send: Supabase Edge Function. Sends queued SMS from public.sms_outbox through Africa's Talking.
// A schedule (pg_cron) calls it every 10 minutes. It runs on Supabase's servers, so the Africa's Talking
// API key never reaches a browser or this repo: it is stored as an Edge Function secret.
//
// Secrets to set (Supabase > Edge Functions > Secrets):
//   AT_USERNAME   'sandbox' while testing (sends nothing real), your Africa's Talking username when live
//   AT_API_KEY    the API key from Africa's Talking (sandbox key while testing)
//   AT_SENDER_ID  leave empty until Safaricom approves NEXTAGE, then set it to NEXTAGE
//   CRON_SECRET   a long random string; only callers that know it can trigger sending
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.

import { createClient } from 'jsr:@supabase/supabase-js@2'

const AT_USERNAME = Deno.env.get('AT_USERNAME') ?? ''
const AT_API_KEY = Deno.env.get('AT_API_KEY') ?? ''
const AT_SENDER_ID = Deno.env.get('AT_SENDER_ID') ?? ''
const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? ''
const AT_URL =
  AT_USERNAME === 'sandbox'
    ? 'https://api.sandbox.africastalking.com/version1/messaging'
    : 'https://api.africastalking.com/version1/messaging'

// Africa's Talking status codes: 100 Processed, 101 Sent, 102 Queued = accepted.
const ACCEPTED = new Set([100, 101, 102])
// Retrying these is pointless (bad number, blacklisted/opted out, bad sender ID): fail at once.
const PERMANENT = new Set([402, 403, 406])
const MAX_ATTEMPTS = 3

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  // Without the secret, anyone who finds this URL could make us send (and pay for) SMS.
  if (!CRON_SECRET || req.headers.get('x-cron-secret') !== CRON_SECRET) return json({ error: 'unauthorized' }, 401)
  if (!AT_USERNAME || !AT_API_KEY) return json({ error: 'Africa\'s Talking secrets not set' }, 500)

  // Quiet hours: only send 08:00-20:00 Nairobi time (UTC+3 all year). Queued messages wait until morning.
  const hour = (new Date().getUTCHours() + 3) % 24
  if (hour < 8 || hour >= 20) return json({ skipped: 'quiet hours' })

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })

  const { data: rows, error } = await db.rpc('claim_sms_batch', { max_rows: 50 })
  if (error) return json({ error: error.message }, 500)

  let sent = 0
  let failed = 0
  for (const r of rows ?? []) {
    const form = new URLSearchParams({ username: AT_USERNAME, to: r.phone, message: r.body })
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
      reason = rec?.status ?? out?.SMSMessageData?.Message ?? `HTTP ${res.status}`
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
      // Back off: 20 min after the 1st failure, 40 after the 2nd. Stops hammering the API when it's down.
      const retryAt = new Date(Date.now() + 2 ** r.attempts * 10 * 60_000).toISOString()
      await db.from('sms_outbox').update({
        status: giveUp ? 'failed' : 'queued', next_attempt_at: retryAt, error: reason.slice(0, 300),
      }).eq('id', r.id)
    }
  }
  return json({ claimed: rows?.length ?? 0, sent, failed })
})
