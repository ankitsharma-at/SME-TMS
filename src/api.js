const URL = import.meta.env.VITE_SCRIPT_URL
export const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
export const HAS_BACKEND = Boolean(URL)

// text/plain body = no CORS preflight. `session` is the 30-day session from `login` (never a raw Google token).
export async function call(action, session, payload = {}) {
  const r = await fetch(URL, { method: 'POST', body: JSON.stringify({ action, session, ...payload }) })
  const d = await r.json()
  if (d.error) throw new Error(d.error)
  return d
}
// Public, aggregate-only numbers for the website. No sign-in, no vehicle numbers, no phone numbers.
export async function publicStats() {
  const r = await fetch(URL + '?action=public')
  const d = await r.json()
  if (d.error) throw new Error(d.error)
  return d
}
// First 9 columns of the 'Dispatch' sheet = the Excel export, same names, same order
export const EXPORT_COLS = ['Date', 'Vehicle Number', 'Driver Name', 'Material / Grade', 'Net Dispatch (MT) at Weight bridge', 'Correction', 'Net Dispatch from mines', 'Correction amount', 'Loading Received']
