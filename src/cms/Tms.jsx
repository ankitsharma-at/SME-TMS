// Vehicle log (TMS). Same behaviour as before, restyled to the SME Group look, with Call and WhatsApp buttons on every vehicle.
import { useEffect, useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import { call, EXPORT_COLS } from '../api'
import { SESSION_ERR } from '../auth'
import { today, tel } from '../lib'
import { Btn, Chip, Empty, Err, PageHead, Panel, Phone, Stat, StatGrid, WhatsApp, inp } from '../ui.jsx'

const PRESETS = [5, 10, 15, 30, 45, 60]
const norm = (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')
const p2 = (n) => String(n).padStart(2, '0')
const fmt = (ms) => { const s = Math.abs(Math.round(ms / 1000)); return p2(Math.floor(s / 60)) + ':' + p2(s % 60) }
const VS = 'Vehicle Status', CS = 'Call Status'
const VCHIP = { new: 'bg-[#eef1f5] text-[#5d6978]', rawana: 'bg-[#fdeeee] text-brand', on_way: 'bg-[#eaf3ff] text-[#3677b7]', arrived: 'bg-[#e7f8f1] text-[#16835e]' }
const CCHIP = { pending: 'bg-[#fff2dc] text-[#a56c15]', answered: 'bg-[#e8f7f0] text-[#18835e]', no_answer: 'bg-[#fff0ed] text-[#bf5a45]' }
const EDGE = { new: 'border-l-[#c9d1dc]', rawana: 'border-l-brand', on_way: 'border-l-[#d99a1e]', arrived: 'border-l-[#168b68]' }

function Clock({ r, now }) {
  const left = new Date(r['Confirm By']).getTime() - now, late = left < 0, tot = r['Timer (min)'] * 60000
  return (
    <div className="min-w-[150px] text-right">
      <b className={`block font-display text-4xl font-extrabold leading-none tabular-nums ${late ? 'text-brand' : 'text-navy'}`}>{late ? '+' : ''}{fmt(left)}</b>
      <i className="my-1.5 block h-1.5 overflow-hidden rounded bg-[#e6eaf0]"><u className={`block h-full transition-[width] duration-1000 ease-linear ${late ? 'bg-brand' : 'bg-navy'}`} style={{ width: late ? '100%' : Math.max(0, left / tot * 100) + '%' }} /></i>
      <small className="text-[11px] text-[#697789]">{late ? 'Rawana confirmation overdue' : 'left to confirm Rawana'}</small>
    </div>
  )
}

function Weigh({ r, save }) {
  const [f, setF] = useState({ 'Driver Name': r['Driver Name'], 'Material / Grade': r['Material / Grade'], 'Net Dispatch (MT) at Weight bridge': r['Net Dispatch (MT) at Weight bridge'], Correction: r.Correction })
  const k = (n) => (e) => setF({ ...f, [n]: e.target.value })
  return (
    <div className="mt-3 grid w-full grid-cols-1 gap-2 border-t border-[#edf0f4] pt-3 sm:grid-cols-2 lg:grid-cols-5">
      {Object.keys(f).map((n) => <label key={n} className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">{n}<input className={inp} value={f[n]} onChange={k(n)} /></label>)}
      <div className="flex items-end"><Btn v="navy" size="md" className="w-full" onClick={() => save(r.ID, f)}>Save weighment</Btn></div>
    </div>
  )
}

export default function Tms({ token, onAuthError }) {
  const [d, setD] = useState({ rows: [], transporters: [], settings: {}, user: '' })
  const [tab, setTab] = useState('dash'), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [loaded, setLoaded] = useState(false)
  const [q, setQ] = useState(''), [date, setDate] = useState(''), [picker, setPicker] = useState(null), [mins, setMins] = useState(15)
  const [now, setNow] = useState(Date.now()), [one, setOne] = useState({ v: '', m: '', t: '' }), [bulk, setBulk] = useState(''), [bt, setBt] = useState(''), [nt, setNt] = useState('')
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i) }, [])
  const run = async (action, payload) => {
    setBusy(true); setErr('')
    try { setD(await call(action, token, payload)); setLoaded(true) } catch (e) { setErr(e.message); if (SESSION_ERR.test(e.message)) onAuthError() }
    setBusy(false)
  }
  useEffect(() => { if (token) run('list') }, [token])
  const upd = (r, patch) => run('update', { id: r.ID, patch })
  const iso = (m = 0) => new Date(Date.now() + m * 60000).toISOString()

  const addRows = (list, t) => {
    if (!t) return setErr('Pick a transporter for every vehicle')
    const have = new Set(d.rows.filter((r) => r.Date === today()).map((r) => norm(r['Vehicle Number'])))
    const dup = list.filter((x) => have.has(norm(x.v))).map((x) => x.v)
    if (dup.length && !confirm(`Already in today's list: ${dup.join(', ')}. Add anyway?`)) return
    run('add', { rows: list.map((x) => ({ Date: today(), 'Vehicle Number': norm(x.v), 'Driver Mobile': x.m, Transporter: t })) })
  }
  const parse = () => bulk.split('\n').map((l) => { const c = l.replace(/[\s,-]/g, ''), m = c.match(/[6-9]\d{9}/); return m ? { m: m[0], v: c.replace(m[0], '').replace(/^\+?91/, '') } : null }).filter((x) => x && x.v)
  const share = (r) => { const u = d.settings.plantLocationUrl; if (!u) return setErr('Set the plant location link first (Dashboard tab)'); open(`https://wa.me/91${r['Driver Mobile']}?text=${encodeURIComponent('Plant location: ' + u)}`, '_blank'); upd(r, { 'Location Shared': 'yes' }) }
  const exportX = () => {
    if (!d.rows.length) return setErr('No records to export yet')
    const ws = XLSX.utils.json_to_sheet(d.rows, { header: EXPORT_COLS }); const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Dispatch'); XLSX.writeFile(wb, `vehicle-dispatch-${today()}.xlsx`)
  }

  const list = useMemo(() => {
    const s = q.toLowerCase().trim()
    return d.rows.filter((r) => (tab === 'hist' ? !date || r.Date === date : r.Date === today() || r[VS] !== 'arrived') &&
      (!s || norm(r['Vehicle Number']).includes(norm(s) || '~') || String(r['Driver Mobile']).includes(s) || r.Transporter.toLowerCase().includes(s))).reverse()
  }, [d.rows, q, date, tab])
  const todays = d.rows.filter((r) => r.Date === today())
  const TABS = [['dash', 'Today'], ['add', 'Add vehicles'], ['hist', 'History']]

  return (
    <main className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6">
      <PageHead eyebrow="SME TerraCore" title="Vehicle log">
        <Btn v="soft" size="md" onClick={() => run('list')} disabled={busy}>{busy ? 'Working…' : 'Refresh'}</Btn>
        <Btn v="navy" size="md" onClick={exportX}>Export Excel</Btn>
      </PageHead>
      {err && <Err>{err}</Err>}
      <nav className="mb-6 flex gap-1.5 border-b border-[#dfe4ec]">
        {TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`-mb-px border-0 border-b-2 bg-transparent px-4 py-2.5 text-[13px] font-bold ${tab === k ? 'border-brand text-[#172334]' : 'border-transparent text-[#788597]'}`}>{l}</button>)}
      </nav>

      {tab === 'add' ? (
        <div className="grid items-start gap-4 lg:grid-cols-[1.1fr_.9fr]">
          <Panel title="Paste many" sub="One vehicle per line: number then 10-digit mobile">
            <textarea className="min-h-[145px] w-full resize-y rounded-[10px] border border-[#dfe5ed] bg-[#fbfcfe] p-3 text-base leading-7 outline-none focus:border-royal focus:ring-4 focus:ring-royal/15 sm:text-xs" placeholder={'RJ14GA1234 9876543210\nRJ27GB5678 9123456780'} value={bulk} onChange={(e) => setBulk(e.target.value)} />
            <div className="mt-2.5 flex flex-wrap gap-2">
              <select className={`${inp} min-w-[170px] flex-1`} value={bt} onChange={(e) => setBt(e.target.value)}><option value="">Transporter for all</option>{d.transporters.map((t) => <option key={t}>{t}</option>)}</select>
              <Btn v="navy" size="md" onClick={() => { const l = parse(); l.length ? (addRows(l, bt), setBulk('')) : setErr("Couldn't detect vehicle and 10-digit mobile numbers. Check the format.") }}>Add {parse().length || ''} vehicles</Btn>
            </div>
          </Panel>
          <div className="flex flex-col gap-4">
            <Panel title="Add one vehicle">
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Vehicle number<input className={inp} placeholder="RJ14GA1234" value={one.v} onChange={(e) => setOne({ ...one, v: e.target.value })} /></label>
                <label className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Driver mobile<input className={inp} inputMode="tel" placeholder="10 digits" value={one.m} onChange={(e) => setOne({ ...one, m: e.target.value })} /></label>
                <label className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Transporter<select className={inp} value={one.t} onChange={(e) => setOne({ ...one, t: e.target.value })}><option value="">Select</option>{d.transporters.map((t) => <option key={t}>{t}</option>)}</select></label>
                <Btn v="navy" size="md" onClick={() => /^[6-9]\d{9}$/.test(one.m.replace(/\D/g, '').slice(-10)) && one.v ? (addRows([{ v: one.v, m: one.m.replace(/\D/g, '').slice(-10) }], one.t), setOne({ v: '', m: '', t: one.t })) : setErr('Enter vehicle number and a valid 10-digit mobile')}>Add vehicle</Btn>
              </div>
            </Panel>
            <Panel title="Transporters">
              <div className="flex gap-2"><input className={`${inp} flex-1`} placeholder="New transporter" value={nt} onChange={(e) => setNt(e.target.value)} /><Btn v="soft" size="md" onClick={() => nt.trim() && (run('transporter', { name: nt.trim() }), setNt(''))}>Save</Btn></div>
            </Panel>
          </div>
        </div>
      ) : (<>
        {tab === 'dash' && <>
          <StatGrid>
            <Stat label="Vehicles today" value={todays.length} tone="dark" />
            <Stat label="Pending call" value={todays.filter((r) => r[CS] === 'pending').length} tone="amber" />
            <Stat label="Rawana / on the way" value={todays.filter((r) => ['rawana', 'on_way'].includes(r[VS])).length} tone="blue" />
            <Stat label="Arrived" value={todays.filter((r) => r[VS] === 'arrived').length} tone="green" />
          </StatGrid>
          <label className="mb-3 flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Plant location link (Google Maps)
            <input className={inp} placeholder="https://maps.app.goo.gl/…" defaultValue={d.settings.plantLocationUrl} key={d.settings.plantLocationUrl} onBlur={(e) => e.target.value !== (d.settings.plantLocationUrl || '') && run('setting', { key: 'plantLocationUrl', value: e.target.value })} /></label>
        </>}
        <div className="mb-3 flex flex-wrap gap-2"><input className={`${inp} min-w-[200px] flex-1`} placeholder="Search vehicle, mobile or transporter" value={q} onChange={(e) => setQ(e.target.value)} />{tab === 'hist' && <input type="date" className={inp} value={date} onChange={(e) => setDate(e.target.value)} />}</div>
        {tab === 'hist' && <p className="my-3 text-[11px] text-[#8591a0]">{list.length} records</p>}
        {!list.length && (loaded ? <Empty>No vehicles here yet. Add the first one in Add vehicles.</Empty> : <Empty>Loading vehicles…</Empty>)}
        <div className="flex flex-col gap-2.5">
          {list.map((r) => (
            <article key={r.ID} className={`flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-[14px] border border-l-[5px] border-[#e6eaf0] bg-white p-4 hover:border-[#cbd8e5] hover:shadow-[0_5px_16px_rgba(29,52,75,.05)] ${EDGE[r[VS]] || ''}`}>
              <div className="min-w-0 flex-1 basis-60">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base font-extrabold tracking-wide text-ink">{r['Vehicle Number']}</h3>
                  <Chip className={VCHIP[r[VS]]}>{String(r[VS]).replace('_', ' ')}</Chip><Chip className={CCHIP[r[CS]]}>{String(r[CS]).replace('_', ' ')}</Chip>
                  {r['Location Shared'] === 'yes' && <Chip className="bg-[#edf5ff] text-[#477eae]">location sent</Chip>}
                  {r[CS] === 'no_answer' && r['Next Follow-up'] && new Date(r['Next Follow-up']).getTime() <= now && <Chip className="bg-[#fff2dc] text-[#a56c15]">Follow-up due</Chip>}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#8a95a3]"><span><b className="text-[#4d5c6e]">{r.Transporter}</b></span><span>{r['Driver Mobile']}</span><span>{r.Date}</span></div>
              </div>
              <div className="flex w-full flex-wrap items-center justify-start gap-1.5 md:w-auto md:max-w-[460px] md:justify-end">
                <Btn as="a" v="call" href={tel(r['Driver Mobile'])} className="max-md:flex-1"><Phone />Call</Btn>
                {r[VS] !== 'arrived' && <Btn v="wa" onClick={() => share(r)} className="max-md:flex-1"><WhatsApp />Send location</Btn>}
                {r[VS] === 'new' && (picker === r.ID ? (
                  <span className="flex flex-wrap gap-1.5">
                    <select className={`${inp} !h-9 !text-xs`} value={PRESETS.includes(mins) ? mins : 'c'} onChange={(e) => e.target.value !== 'c' && setMins(+e.target.value)}>{PRESETS.map((m) => <option key={m} value={m}>{m} min</option>)}<option value="c">Custom</option></select>
                    <input type="number" min="1" className={`${inp} !h-9 w-20 !text-xs`} value={mins} onChange={(e) => setMins(Math.max(1, +e.target.value))} />
                    <Btn v="red" onClick={() => { upd(r, { [VS]: 'rawana', 'Rawana At': iso(), 'Timer (min)': mins, 'Confirm By': iso(mins) }); setPicker(null) }}>Start timer</Btn>
                  </span>) : <Btn v="red" onClick={() => setPicker(r.ID)}>Rawana</Btn>)}
                {r[VS] === 'rawana' && <><Clock r={r} now={now} /><Btn v="navy" onClick={() => upd(r, { [VS]: 'on_way' })}>Confirm Rawana</Btn></>}
                {r[VS] === 'on_way' && <Btn v="arrive" onClick={() => upd(r, { [VS]: 'arrived', 'Arrived At': iso() })}>Mark arrived</Btn>}
                {r[VS] !== 'arrived' && <>
                  <Btn onClick={() => upd(r, { [CS]: 'answered', 'Next Follow-up': '' })}>Call answered</Btn>
                  <Btn onClick={() => upd(r, { [CS]: 'no_answer', 'Next Follow-up': iso(30) })}>No answer, follow up in 30 min</Btn></>}
                <Btn v="danger" onClick={() => confirm(`Delete ${r['Vehicle Number']}? This cannot be undone.`) && run('delete', { id: r.ID })}>Delete</Btn>
              </div>
              {r[VS] === 'arrived' && <Weigh key={r.ID + r.Correction} r={r} save={(id, f) => run('update', { id, patch: f })} />}
              {r[VS] === 'arrived' && r['Net Dispatch from mines'] !== '' && <p className="flex w-full flex-wrap gap-x-5 gap-y-1 rounded-[10px] bg-[#f4f6f8] px-3 py-2.5 text-[13px]"><span>Net from mines <b>{r['Net Dispatch from mines']} MT</b></span><span>Correction amount <b>₹{r['Correction amount']}</b></span><span>Loading received <b>₹{r['Loading Received']}</b></span></p>}
            </article>
          ))}
        </div>
      </>)}
    </main>
  )
}
