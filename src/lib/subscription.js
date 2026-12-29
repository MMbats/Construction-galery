// Same rule as has_active_sub() in the database: a cancelled buyer keeps the time they paid for.
export const isPaidUntil = (status, end) => !!end && status !== 'expired' && new Date(end) > new Date()
