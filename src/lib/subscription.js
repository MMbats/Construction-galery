// Same rule as has_active_sub() in the database: a cancelled buyer keeps the time they paid for.
export const isPaidUntil = (status, end) => !!end && status !== 'expired' && new Date(end) > new Date()

// a cancelled buyer can pay again in the last 3 days of their paid time, the same rule as paystack_start
export const payAgainFrom = (end) => new Date(new Date(end) - 3 * 86400000)
export const canPayAgain = (end) => payAgainFrom(end) <= new Date()
