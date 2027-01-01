import { supabase } from './supabase'

// Runs one action of the paystack edge function and gives back { data, error } with a readable error.
export async function paystack(action, extra = {}) {
  const { data, error } = await supabase.functions.invoke('paystack', { body: { action, ...extra } })
  if (!error) return { data }
  const body = await error.context?.json?.().catch(() => null)
  return { error: { message: body?.error ?? 'Could not reach the payment service. Check your internet and try again.' } }
}
