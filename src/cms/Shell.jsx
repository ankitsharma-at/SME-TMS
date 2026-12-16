import { useEffect, useRef, useState } from 'react'
import { CLIENT_ID } from '../api'
import { loadSession, login, logout } from '../auth'
import Footer from '../site/Footer.jsx'
import { Err } from '../ui.jsx'
import { APP, MODULES } from './modules.js'

export default function Shell({ hash }) {
  const [sess, setSess] = useState(loadSession), [err, setErr] = useState(''), btn = useRef()
  const id = hash.startsWith('#/tms') ? 'tms' : hash.split('/')[2] || 'dashboard'
  const mod = MODULES.find((m) => m.id === id) || MODULES[0]

  useEffect(() => {
    if (sess) return
    const t = setInterval(() => {
      if (!window.google || !btn.current) return
      clearInterval(t)
      google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: (r) => login(r.credential).then((s) => { setErr(''); setSess(s) }).catch((e) => setErr(e.message)),
      })
      google.accounts.id.renderButton(btn.current, { theme: 'outline', size: 'large' })
    }, 200)
    return () => clearInterval(t)
  }, [sess])

  const out = () => { logout(); setSess(null) }

  if (!sess) return (
    <div className="min-h-screen">
      <main className="mx-auto grid max-w-md justify-items-center gap-3 px-5 pt-[12vh] text-center">
        <img src="/logos/terracore.png" alt="" className="size-28" />
        <h1 className="font-display text-xl font-extrabold text-navy">{APP.name}</h1>
        <p className="text-sm text-[#566377]">Sign in with a Google account that the spreadsheet is shared with. You stay signed in on this device for 30 days.</p>
        {err && <Err>{err}</Err>}
        <div ref={btn} className="min-h-10" />
        <a href="#/" className="text-sm font-semibold text-navy">Back to website</a>
      </main>
    </div>
  )
  return (
    <div className="min-h-screen pb-8">
      <header className="sticky top-0 z-10 bg-navy pt-[env(safe-area-inset-top,0px)] text-white shadow-[0_3px_14px_rgba(16,24,39,.15)]">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
          <a href="#/cms" className="flex items-center gap-2.5 text-white no-underline"><img src="/logos/terracore.png" alt="" className="size-11" /><span className="font-display text-sm font-extrabold">{APP.short}</span></a>
          <div className="flex items-center gap-3 text-xs">
            <span className="hidden text-[#b8c6e6] sm:inline">{sess.user}</span>
            <a href="#/" className="font-bold text-white no-underline">Website</a>
            <button onClick={out} className="rounded-lg border border-white/30 bg-transparent px-2.5 py-1.5 font-bold text-white hover:bg-white/10">Sign out</button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-[1120px] gap-1 overflow-x-auto px-3 pb-2 sm:px-5">
          {MODULES.map((m) => (
            <a key={m.id} href={'#/cms/' + m.id} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] no-underline ${m.id === mod.id ? 'bg-white font-bold text-navy' : 'text-[#cfdaf5] hover:bg-white/10'}`}>{m.label}</a>
          ))}
        </nav>
      </header>
      <mod.Component key={mod.id} token={sess.token} onAuthError={out} />
      <Footer />
    </div>
  )
}
