// CMS > Website dashboard. Chooses what the public website shows. Separate from the main Dashboard on purpose.
import { useEffect, useState } from 'react'
import { call } from '../api'
import { SESSION_ERR } from '../auth'
import { Btn, Empty, Err, PageHead, Panel, inp } from '../ui.jsx'
import { WebBoard } from '../site/WebBoard.jsx'

const DEFAULT = { enabled: true, heading: 'Live from our plant', kpis: true, trend: true, materials: true }
const BLOCKS = [['kpis', 'Headline numbers', 'Vehicles and MT dispatched today and this month'], ['trend', 'Daily dispatch chart', 'Last 14 days with records'], ['materials', 'Material-wise bars', 'This month, by material / grade']]
const parse = (s) => { try { return { ...DEFAULT, ...(typeof s === 'string' ? JSON.parse(s) : s || {}) } } catch { return DEFAULT } }

export default function WebDash({ token, onAuthError }) {
  const [cfg, setCfg] = useState(null), [err, setErr] = useState(''), [saved, setSaved] = useState(false), [busy, setBusy] = useState(false), [rk, setRk] = useState(0)
  const [d, setD] = useState(null), [pErr, setPErr] = useState('')
  const fail = (e) => { setErr(e.message); SESSION_ERR.test(e.message) && onAuthError() }
  useEffect(() => { call('list', token).then((r) => setCfg(parse(r.settings.webDashboard))).catch(fail) }, [])
  // signed-in preview: full numbers even while the section is hidden on the website
  useEffect(() => { call('preview', token).then((x) => { setD(x); setPErr('') }).catch((e) => setPErr(e.message)) }, [rk])
  const save = () => {
    setBusy(true); setErr('')
    call('setting', token, { key: 'webDashboard', value: JSON.stringify(cfg) }).then(() => { setSaved(true); setRk((x) => x + 1); setTimeout(() => setSaved(false), 2500) }).catch(fail).finally(() => setBusy(false))
  }
  const set = (k, v) => setCfg({ ...cfg, [k]: v })
  const preview = d && { ...d, cfg }   // preview reacts to the toggles before saving

  return (
    <main className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6">
      <PageHead eyebrow="Shown on the public website" title="Website dashboard">
        <Btn v="soft" size="md" as="a" href="#/" >View website</Btn>
        <Btn v="navy" size="md" onClick={save} disabled={busy || !cfg}>{saved ? 'Saved ✓' : 'Save changes'}</Btn>
      </PageHead>
      <p className="mb-5 max-w-2xl text-sm leading-relaxed text-[#566377]">This dashboard reads the same Dispatch data as the main Dashboard, but it has its own fixed layout. Rearranging the main Dashboard never changes it. Only totals are published: no vehicle numbers, driver names, phone numbers or transporters.</p>
      {err && <Err>{err}</Err>}
      {!cfg ? <Empty>Loading settings…</Empty> : <>
        <Panel title="What the website shows" className="mb-5">
          <label className="mb-4 flex items-center gap-2.5 text-sm font-bold"><input type="checkbox" className="size-4 accent-navy" checked={cfg.enabled} onChange={(e) => set('enabled', e.target.checked)} />Show the live section on the website</label>
          <label className="mb-4 flex max-w-md flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Section heading<input className={inp} value={cfg.heading} onChange={(e) => set('heading', e.target.value)} /></label>
          <div className="grid gap-3 sm:grid-cols-3">
            {BLOCKS.map(([k, t, s]) => (
              <label key={k} className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#e6eaf0] p-3 has-[:checked]:border-navy has-[:checked]:bg-[#f1f4fa]">
                <input type="checkbox" className="mt-0.5 size-4 accent-navy" checked={cfg[k]} onChange={(e) => set(k, e.target.checked)} /><span><b className="block text-sm">{t}</b><small className="text-xs text-[#697789]">{s}</small></span>
              </label>
            ))}
          </div>
        </Panel>
        <h2 className="mb-3 font-display text-base font-extrabold">Preview</h2>
        <div className="rounded-2xl border border-dashed border-[#d7dee8] bg-white p-4 sm:p-6">
          {pErr ? <p className="text-xs text-[#8f1519]">Couldn't load numbers: {pErr}. Update and redeploy the Apps Script (see README).</p> : !preview ? <p className="text-xs text-[#7d8998]">Loading…</p> :
            !cfg.enabled ? <p className="text-xs text-[#7d8998]">Hidden: the website will not show this section.</p> :
            <><h3 className="mb-5 font-display text-2xl font-extrabold text-navy">{cfg.heading}</h3><WebBoard d={preview} /></>}
        </div>
      </>}
    </main>
  )
}
