// Sign in with Google once; the server answers with a 30-day session that we keep on this device.
import { call } from './api'
const KEY = 'sme-cms-session'
export const SESSION_ERR = /session|token|access denied/i

export function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    if (s && s.token && s.expires > Date.now()) return s
  } catch {}
  return null
}
export async function login(idToken) {
  const d = await call('login', null, { idToken })
  const s = { token: d.session, expires: d.expires, user: d.user }
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {}
  return s
}
export function logout() {
  try { localStorage.removeItem(KEY) } catch {}
  try { window.google?.accounts.id.disableAutoSelect() } catch {}
}
