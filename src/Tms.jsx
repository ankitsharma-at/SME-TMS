import { useEffect, useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { call, EXPORT_COLS } from './api'

const PRESETS = [5, 10, 15, 30, 45, 60]
const today = () => new Date().toLocaleDateString('en-CA')
const norm = (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')
const p2 = (n) => String(n).padStart(2, '0')
const fmt = (ms) => { const s = Math.abs(Math.round(ms / 1000)); return p2(Math.floor(s / 60)) + ':' + p2(s % 60) }
const VS = 'Vehicle Status', CS = 'Call Status'

function Clock({ r, now }) {
  const left = new Date(r['Confirm By']).getTime() - now, late = left < 0, tot = r['Timer (min)'] * 60000
  return (<div className={'clock' + (late ? ' late' : '')}><b>{late ? '+' : ''}{fmt(left)}</b>
    <i><u style={{ width: late ? '100%' : Math.max(0, left / tot * 100) + '%' }} /></i>
    <small>{late ? 'Rawana confirmation overdue' : 'left to confirm Rawana'}</small></div>)
}

function Weigh({ r, save }) {
  const [f, setF] = useState({ 'Driver Name': r['Driver Name'], 'Material / Grade': r['Material / Grade'], 'Net Dispatch (MT) at Weight bridge': r['Net Dispatch (MT) at Weight bridge'], Correction: r.Correction })
  const k = (n) => (e) => setF({ ...f, [n]: e.target.value })
  return (<div className="weigh">{Object.keys(f).map((n) => <input key={n} placeholder={n} value={f[n]} onChange={k(n)} />)}
    <button className="btn" onClick={() => save(r.ID, f)}>Save weighment</button></div>)
}

export default function Tms({ token, onAuthError }) {
  const [d, setD] = useState({ rows: [], transporters: [], settings: {}, user: '' })
  const [tab, setTab] = useState('dash'), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const [q, setQ] = useState(''), [date, setDate] = useState(''), [picker, setPicker] = useState(null), [mins, setMins] = useState(15)
  const [now, setNow] = useState(Date.now()), [one, setOne] = useState({ v: '', m: '', t: '' }), [bulk, setBulk] = useState(''), [bt, setBt] = useState(''), [nt, setNt] = useState('')
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i) }, [])
  const run = async (action, payload) => {
    setBusy(true); setErr('')
    try { setD(await call(action, token, payload)) } catch (e) { setErr(e.message); if (/token/i.test(e.message)) onAuthError() }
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
  const share = (r) => { const u = d.settings.plantLocationUrl; if (!u) return setErr('Set the plant location link first'); open(`https://wa.me/91${r['Driver Mobile']}?text=${encodeURIComponent('Plant location: ' + u)}`, '_blank'); upd(r, { 'Location Shared': 'yes' }) }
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

  return (<>
    <div className="row toolbar"><button className="btn ghost" onClick={() => run('list')} disabled={busy}>Refresh</button><button className="btn ghost" onClick={exportX}>Export Excel</button></div>
    <main className="tms">
      {err && <p className="err" role="alert">{err}</p>}
      <nav className="tabs">{[['dash', 'Dashboard'], ['add', 'Add vehicles'], ['hist', 'History']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</nav>
      {tab === 'add' ? (<section className="card">
        <h2>Add one vehicle</h2>
        <div className="row"><input placeholder="Vehicle number" value={one.v} onChange={(e) => setOne({ ...one, v: e.target.value })} /><input placeholder="Driver mobile (10 digits)" value={one.m} onChange={(e) => setOne({ ...one, m: e.target.value })} />
          <select value={one.t} onChange={(e) => setOne({ ...one, t: e.target.value })}><option value="">Transporter</option>{d.transporters.map((t) => <option key={t}>{t}</option>)}</select>
          <button className="btn" onClick={() => /^[6-9]\d{9}$/.test(one.m.replace(/\D/g, '').slice(-10)) && one.v ? (addRows([{ v: one.v, m: one.m.replace(/\D/g, '').slice(-10) }], one.t), setOne({ v: '', m: '', t: one.t })) : setErr('Enter vehicle number and a valid 10-digit mobile')}>Add vehicle</button></div>
        <h2>Paste many</h2><textarea rows="5" placeholder={'RJ14GA1234 9876543210\nRJ27GB5678 9123456780'} value={bulk} onChange={(e) => setBulk(e.target.value)} />
        <div className="row"><select value={bt} onChange={(e) => setBt(e.target.value)}><option value="">Transporter for all</option>{d.transporters.map((t) => <option key={t}>{t}</option>)}</select>
          <button className="btn" onClick={() => { const l = parse(); l.length ? (addRows(l, bt), setBulk('')) : setErr("Couldn't detect vehicle and 10-digit mobile numbers. Check the format.") }}>Add {parse().length || ''} vehicles</button></div>
        <h2>Transporters</h2><div className="row"><input placeholder="New transporter" value={nt} onChange={(e) => setNt(e.target.value)} /><button className="btn ghost" onClick={() => nt.trim() && (run('transporter', { name: nt.trim() }), setNt(''))}>Save transporter</button></div>
      </section>) : (<>
        {tab === 'dash' && <section className="stats">{[['Today', todays.length], ['Pending call', todays.filter((r) => r[CS] === 'pending').length], ['Rawana / on the way', todays.filter((r) => ['rawana', 'on_way'].includes(r[VS])).length], ['Arrived', todays.filter((r) => r[VS] === 'arrived').length]].map(([l, n]) => <div key={l}><b>{n}</b><small>{l}</small></div>)}</section>}
        {tab === 'dash' && <div className="row"><input placeholder="Plant location link (Google Maps)" defaultValue={d.settings.plantLocationUrl} onBlur={(e) => e.target.value !== (d.settings.plantLocationUrl || '') && run('setting', { key: 'plantLocationUrl', value: e.target.value })} /></div>}
        <div className="row"><input placeholder="Search vehicle, mobile or transporter" value={q} onChange={(e) => setQ(e.target.value)} />{tab === 'hist' && <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</div>
        {!list.length && <p className="empty">No vehicles here yet. Add the first one in Add vehicles.</p>}
        {list.map((r) => (<article key={r.ID} className={'veh ' + r[VS]}>
          <div className="info"><b>{r['Vehicle Number']}</b> <span className="tag">{r[VS].replace('_', ' ')}</span> <span className="tag">{r[CS].replace('_', ' ')}</span>
            <p>{r.Transporter} · <a href={'tel:' + r['Driver Mobile']}>{r['Driver Mobile']}</a> · {r.Date}</p></div>
          <div className="act">
            {r[VS] === 'new' && (picker === r.ID ? (<span className="pick"><select value={PRESETS.includes(mins) ? mins : 'c'} onChange={(e) => e.target.value !== 'c' && setMins(+e.target.value)}>{PRESETS.map((m) => <option key={m} value={m}>{m} min</option>)}<option value="c">Custom</option></select>
              <input type="number" min="1" value={mins} onChange={(e) => setMins(Math.max(1, +e.target.value))} />
              <button className="btn" onClick={() => { upd(r, { [VS]: 'rawana', 'Rawana At': iso(), 'Timer (min)': mins, 'Confirm By': iso(mins) }); setPicker(null) }}>Start timer</button></span>) : <button className="btn red" onClick={() => setPicker(r.ID)}>Rawana</button>)}
            {r[VS] === 'rawana' && <><Clock r={r} now={now} /><button className="btn" onClick={() => upd(r, { [VS]: 'on_way' })}>Confirm Rawana</button></>}
            {r[VS] === 'on_way' && <button className="btn" onClick={() => upd(r, { [VS]: 'arrived', 'Arrived At': iso() })}>Mark arrived</button>}
            {r[VS] !== 'arrived' && <><button className="btn ghost" onClick={() => upd(r, { [CS]: 'answered', 'Next Follow-up': '' })}>Call answered</button>
              <button className="btn ghost" onClick={() => upd(r, { [CS]: 'no_answer', 'Next Follow-up': iso(30) })}>No answer, follow up in 30 min</button>
              <button className="btn ghost" onClick={() => share(r)}>Send location</button></>}
            {r[CS] === 'no_answer' && r['Next Follow-up'] && new Date(r['Next Follow-up']).getTime() <= now && <span className="tag due">Follow-up due</span>}
            <button className="btn ghost" onClick={() => confirm(`Delete ${r['Vehicle Number']}? This cannot be undone.`) && run('delete', { id: r.ID })}>Delete</button>
          </div>
          {r[VS] === 'arrived' && <Weigh key={r.ID + r.Correction} r={r} save={(id, f) => run('update', { id, patch: f })} />}
          {r[VS] === 'arrived' && r['Net Dispatch from mines'] !== '' && <small>Net from mines {r['Net Dispatch from mines']} MT · Correction amount ₹{r['Correction amount']} · Loading received ₹{r['Loading Received']}</small>}
        </article>))}
      </>)}
    </main></>)
}
