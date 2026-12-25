import { useEffect, useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { call, EXPORT_COLS } from '../api'
import { SESSION_ERR } from '../auth'
import { today, tel } from '../lib'
import { VS, CS, RS, NET, WB, LOAD, toNumber, isComplete, statusOf, isAwaitingArrival, dispatchDate, correctionFee } from '../dispatch'
import { Btn, Chip, Empty, Err, PageHead, Panel, Phone, Stat, StatGrid, WhatsApp, inp } from '../ui.jsx'

const norm = (v = '') => String(v).toUpperCase().replace(/[^A-Z0-9]/g, '')
const iso = (mins = 0) => new Date(Date.now() + mins * 60000).toISOString()
const dateISO = () => today()
const safe = (v) => String(v ?? '')
const rawanaTimer = (r) => Number(r['Timer (min)'] || 180)
const expiry = (r) => new Date(r['Confirm By'] || new Date(new Date(r['Rawana At'] || 0).getTime() + rawanaTimer(r) * 60000)).getTime()
const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }
const VCHIP = {
  registered: 'bg-[#eef1f5] text-[#5d6978]', on_the_way: 'bg-[#eaf3ff] text-[#3677b7]',
  at_transport_office: 'bg-[#fff2dc] text-[#a56c15]', delayed_tomorrow: 'bg-[#fff2dc] text-[#a56c15]',
  arrived: 'bg-[#e7f8f1] text-[#16835e]', loaded: 'bg-[#e7f8f1] text-[#16835e]',
  rawana_unconfirmed: 'bg-[#fdeeee] text-brand', rawana_confirmed: 'bg-[#eaf3ff] text-[#3677b7]',
  weighment_completed: 'bg-[#e7f8f1] text-[#16835e]', blacklisted: 'bg-[#fdeeee] text-brand', rawana_generation_failed: 'bg-[#fff2dc] text-[#a56c15]'
}
const label = (v) => safe(v).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

function Countdown({ row, now }) {
  const left = expiry(row) - now
  return <div className="min-w-[125px] text-right"><b className={`block font-display text-3xl font-extrabold tabular-nums ${left <= 0 ? 'text-brand' : 'text-navy'}`}>{fmt(left)}</b><small className="text-[11px] text-[#697789]">{left <= 0 ? 'Rawana expiry reached' : 'Time to confirm Rawana'}</small></div>
}

function Weighment({ row, onSave, pending }) {
  const [form, setForm] = useState({
    'Driver Name': row['Driver Name'] || row['Driver Mobile'] || '',
    'Material / Grade': row['Material / Grade'] || '',
    [WB]: row[WB] ?? '',
    Correction: row.Correction ?? ''
  })
  const [problem, setProblem] = useState('')
  const change = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))
  const save = () => {
    const weight = Number(String(form[WB]).trim()), correction = Number(String(form.Correction).trim() || 0)
    if (!(weight > 0) || !Number.isFinite(correction) || !(weight + correction > 0)) return setProblem('Enter the net weight in MT as a number above 0. Correction must be a number or blank.')
    setProblem(''); onSave(row, { ...form, [WB]: weight, Correction: String(form.Correction).trim() === '' ? '' : correction })
  }
  return <div className="mt-3 grid w-full grid-cols-1 gap-2 border-t border-[#edf0f4] pt-3 sm:grid-cols-2 lg:grid-cols-5">
    {Object.keys(form).map((key) => <label key={key} className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">{key}<input className={inp} inputMode={key === WB || key === 'Correction' ? 'decimal' : undefined} value={form[key]} onChange={change(key)} /></label>)}
    <div className="flex items-end"><Btn v="navy" size="md" className="min-h-11 w-full" disabled={pending} onClick={save}>{pending ? 'Saving…' : 'Save weighment'}</Btn></div>
    {problem && <p role="alert" className="text-xs font-bold text-brand sm:col-span-2 lg:col-span-5">{problem}</p>}
  </div>
}

function VehicleCard({ row, now, pending, timerMinutes, update, shareLocation, saveWeighment }) {
  const status = statusOf(row)
  const complete = isComplete(row)
  const callUrl = tel(row['Driver Mobile'])
  const dmgUrl = `https://mines.rajasthan.gov.in/DMG2/Public/eRawannaStatus/${row['Vehicle Number']}`
  const mark = (nextStatus, patch = {}, done = `${label(nextStatus)} saved`) => update(row, { [VS]: nextStatus, ...patch }, done)
  const markArrived = () => mark('arrived', row['Arrived At'] ? {} : { 'Arrived At': iso(), 'Arrival Date': dateISO() }, 'Arrived')
  const markLoaded = () => mark('loaded', { 'Loaded At': iso() }, 'Loaded')
  const beginRawana = () => {
    const dispatchDay = dateISO()
    mark('rawana_unconfirmed', { [RS]: 'unconfirmed', 'Rawana At': iso(), 'Timer (min)': timerMinutes, 'Confirm By': iso(timerMinutes), 'Date': dispatchDay, 'Dispatch Date': dispatchDay, 'Rawana Generation Error': '' }, 'e-Rawana recorded')
  }
  const rawanaFailed = () => mark('rawana_generation_failed', { [RS]: 'generation_failed', 'Rawana Generation Error': 'GPS / DMG site issue' }, 'Rawana failure recorded')
  const retryRawana = () => mark('loaded', { [RS]: 'not_generated' }, 'Ready to retry Rawana')
  const confirmRawana = () => mark('rawana_confirmed', { [RS]: 'confirmed', 'Rawana Confirmed At': iso() }, 'Rawana confirmed')
  const markExpired = () => mark('blacklisted', { [RS]: 'expired', 'Blacklisted At': iso(), 'Blacklist Reason': 'Rawana confirmation expiry' }, 'Vehicle blacklisted')

  // The next step for this vehicle, always on the card itself.
  const next = complete ? null
    : isAwaitingArrival(row) ? { text: 'Arrived', run: markArrived }
    : status === 'arrived' ? { text: 'Mark Loaded', run: markLoaded }
    : status === 'loaded' ? { text: 'e-Rawana Generated', run: beginRawana, hint: `Generate the e-Rawana on DMG first, then tap. This starts the ${timerMinutes}-minute confirmation timer.`, other: { text: 'Generation failed', run: rawanaFailed } }
    : status === 'rawana_generation_failed' ? { text: 'Retry Rawana', run: retryRawana }
    : status === 'rawana_unconfirmed' ? { text: 'Confirm Rawana', run: confirmRawana }
    : null
  const menuItem = 'rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50 disabled:opacity-50'
  const closeMenu = (e) => e.target.closest('button') && e.currentTarget.closest('details').removeAttribute('open')

  return <article data-vehicle={row['Vehicle Number']} className="rounded-[14px] border border-l-[5px] border-[#e6eaf0] bg-white p-3 shadow-sm sm:p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1 basis-60">
        <div className="flex flex-wrap items-center gap-2"><h3 className="font-display text-base font-extrabold tracking-wide text-ink">{row['Vehicle Number']}</h3><Chip className={VCHIP[complete ? 'weighment_completed' : status] || 'bg-[#eef1f5] text-[#5d6978]'}>{complete ? 'Complete' : label(status)}</Chip>{row[CS] && <Chip className={row[CS] === 'answered' ? 'bg-[#e8f7f0] text-[#18835e]' : 'bg-[#fff2dc] text-[#a56c15]'}>{label(row[CS])}</Chip>}</div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#8a95a3]"><span><b className="text-[#4d5c6e]">{row.Transporter || 'Transporter not set'}</b></span><span>{row['Driver Name'] || row['Driver Mobile']}</span><span>{row['Driver Mobile']}</span><span>{complete || row['Dispatch Date'] ? 'Dispatch' : 'Date'}: {dispatchDate(row) || '—'}</span>{row['Arrived At'] && <span>Arrived: {new Date(row['Arrived At']).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>}</div>
      </div>

      <div className="flex w-full flex-wrap items-stretch gap-2 sm:w-auto sm:items-center">
        <Btn as="a" v="call" href={callUrl} className="flex-1 sm:flex-none"><Phone /><span className="text-xs sm:text-sm">Call</span></Btn>
        <Btn v="wa" onClick={() => shareLocation(row)} className="flex-1 sm:flex-none"><WhatsApp /><span className="text-xs sm:text-sm">WhatsApp</span></Btn>
        <Btn v="soft" onClick={() => window.open(dmgUrl, '_blank', 'noopener,noreferrer')} className="flex-1 sm:flex-none">
          <span className="text-xs sm:text-sm"><span className="sm:hidden">DMG</span><span className="hidden sm:inline">Check Rawana on DMG</span></span>
        </Btn>

        {/* Three-dot menu: secondary actions only */}
        {!complete && (
          <details className="relative">
            <summary className="flex h-full min-h-[40px] w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-[#dfe5ed] text-xl font-bold leading-none text-[#536174] hover:bg-slate-50" aria-label="More actions">⋮</summary>
            <div onClick={closeMenu} className="absolute right-0 z-50 mt-2 flex min-w-[220px] flex-col gap-1 rounded-xl border border-[#dfe5ed] bg-white p-2 shadow-xl">
              {isAwaitingArrival(row) && <>
                <button type="button" disabled={pending} className={menuItem} onClick={() => mark('on_the_way', { 'Arrival Estimate': 'today' })}>Set: On the way</button>
                <button type="button" disabled={pending} className={menuItem} onClick={() => mark('at_transport_office')}>Set: At transport office</button>
                <button type="button" disabled={pending} className={menuItem} onClick={() => mark('delayed_tomorrow', { 'Expected Arrival Date': new Date(Date.now() + 864e5).toLocaleDateString('en-CA') })}>Delayed — arrives tomorrow</button>
              </>}
              <button type="button" disabled={pending} className={`${menuItem} text-red-600`} onClick={() => window.confirm(`Delete ${row['Vehicle Number']}? This cannot be undone.`) && update(row, { __action: 'delete' }, 'Vehicle deleted')}>Delete vehicle</button>
            </div>
          </details>
        )}
      </div>
    </div>

    {next && <div className="mt-3 border-t border-[#edf0f4] pt-3">
      <div className="flex flex-wrap gap-2">
        <Btn v="navy" size="md" className="min-h-11 flex-[2] !text-sm sm:flex-none sm:!px-8" disabled={pending} onClick={next.run}>{pending ? 'Saving…' : next.text}</Btn>
        {next.other && <Btn v="danger" size="md" className="min-h-11 flex-1 sm:flex-none" disabled={pending} onClick={next.other.run}>{next.other.text}</Btn>}
      </div>
      {next.hint && <p className="mt-1.5 text-[11px] text-[#697789]">{next.hint}</p>}
    </div>}

    {!complete && status === 'rawana_unconfirmed' && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#fff5f4] p-3"><div><b className="text-sm text-brand">e-Rawana unconfirmed</b><p className="text-xs text-[#697789]">Expiry: {row['Confirm By'] ? new Date(row['Confirm By']).toLocaleString('en-IN') : '—'}</p></div><Countdown row={row} now={now}/>{expiry(row) <= now && <Btn v="red" disabled={pending} onClick={markExpired}>Blacklist expired vehicle</Btn>}</div>}
    {!complete && status === 'rawana_generation_failed' && <p className="mt-3 rounded-lg bg-[#fff2dc] p-3 text-sm text-[#a56c15]">e-Rawana generation failed: {row['Rawana Generation Error'] || 'GPS / DMG site issue'}. Vehicle is not blacklisted; retry after resolving.</p>}
    {!complete && status === 'blacklisted' && <p className="mt-3 rounded-lg bg-[#fdeeee] p-3 text-sm text-brand">Blacklisted at {row['Blacklisted At'] ? new Date(row['Blacklisted At']).toLocaleString('en-IN') : 'expiry'}. {row['Blacklist Reason'] || ''}</p>}
    {complete && <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#edf0f4] pt-3 sm:grid-cols-4"><div><small className="text-xs text-[#697789]">Net dispatch</small><p className="font-display text-xl font-extrabold">{row[NET]} MT</p></div><div><small className="text-xs text-[#697789]">Correction</small><p className="font-display text-xl font-extrabold">{row.Correction || '0'} MT</p></div><div><small className="text-xs text-[#697789]">Correction fee</small><p className="font-bold">₹{correctionFee(row)}</p></div><div><small className="text-xs text-[#697789]">Loading received</small><p className="font-bold">₹{toNumber(row[LOAD]).toLocaleString('en-IN')}</p></div></div>}
    {!complete && (status === 'rawana_confirmed' || status === 'weighment_completed') && <Weighment row={row} pending={pending} onSave={saveWeighment}/>}
  </article>
}

export default function Tms({ token, onAuthError }) {
  const [data, setData] = useState({ rows: [], transporters: [], settings: {}, user: '' })
  const [tab, setTab] = useState('today'), [error, setError] = useState(''), [busy, setBusy] = useState(false), [loaded, setLoaded] = useState(false)
  const [search, setSearch] = useState(''), [historyDate, setHistoryDate] = useState(''), [now, setNow] = useState(Date.now())
  const [one, setOne] = useState({ vehicle: '', mobile: '', transporter: '' }), [bulk, setBulk] = useState(''), [bulkTransporter, setBulkTransporter] = useState(''), [newTransporter, setNewTransporter] = useState('')
  const [timerMinutes, setTimerMinutes] = useState(Number(data.settings.rawanaTimerMinutes || 180))
  const expiredHandled = useRef(new Set())
  const [incompleteFilter, setIncompleteFilter] = useState('all')
  const [completedMonth, setCompletedMonth] = useState(today().slice(0, 7))
  const [pendingIds, setPendingIds] = useState([]), [notice, setNotice] = useState(null)
  const queue = useRef(Promise.resolve()), waiting = useRef(0), locked = useRef(new Set())
  useEffect(() => { if (!notice?.ok) return; const t = setTimeout(() => setNotice(null), 3500); return () => clearTimeout(t) }, [notice])

  // Requests run one after another, so an older response can never overwrite a newer one.
  const run = (action, payload = {}) => {
    waiting.current += 1; setBusy(true); setError('')
    const job = queue.current
      .then(() => call(action, token, payload))
      .then((result) => { setData(result); setLoaded(true); return { result } })
      .catch((e) => { setError(e.message); if (SESSION_ERR.test(e.message)) onAuthError(); return { error: e.message } })
      .finally(() => { waiting.current -= 1; if (!waiting.current) setBusy(false) })
    queue.current = job
    return job
  }
  useEffect(() => { if (token) run('list') }, [token])
  useEffect(() => { const interval = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(interval) }, [])
  useEffect(() => { setTimerMinutes(Number(data.settings.rawanaTimerMinutes || 180)) }, [data.settings.rawanaTimerMinutes])

  // Opportunistically persist expiry when the page is open. For guaranteed server-side expiry while closed,
  // the Apps Script backend should also evaluate Confirm By during list/periodic trigger processing.
  useEffect(() => {
    data.rows.forEach((row) => {
      if (statusOf(row) === 'rawana_unconfirmed' && !isComplete(row) && (row['Confirm By'] || row['Rawana At']) && expiry(row) <= now && !expiredHandled.current.has(row.ID)) {
        expiredHandled.current.add(row.ID)
        update(row, { [VS]: 'blacklisted', [RS]: 'expired', 'Blacklisted At': iso(), 'Blacklist Reason': 'Rawana confirmation expiry' }, 'Rawana expired: vehicle blacklisted')
      }
    })
  }, [data.rows, now])

  // One request per vehicle at a time; success is checked against what the sheet sends back.
  const update = async (row, patch, done = 'Saved') => {
    if (locked.current.has(row.ID)) return
    locked.current.add(row.ID); setPendingIds([...locked.current]); setNotice(null)
    const remove = patch.__action === 'delete'
    let { result, error: problem } = await run(remove ? 'delete' : 'update', remove ? { id: row.ID } : { id: row.ID, patch })
    if (!problem && !remove && patch[VS]) {
      const saved = result.rows.find((r) => r.ID === row.ID)
      if (!saved || statusOf(saved) !== patch[VS]) problem = 'The sheet did not save this change.'
    }
    if (problem) await run('list')
    setNotice({ ok: !problem, text: `${row['Vehicle Number']}: ${problem || done}` })
    locked.current.delete(row.ID); setPendingIds([...locked.current])
  }
  const shareLocation = (row) => {
    const url = data.settings.plantLocationUrl
    if (!url) return setNotice({ ok: false, text: 'Set the plant location link first in the Today dashboard.' })
    window.open(`https://wa.me/91${row['Driver Mobile']}?text=${encodeURIComponent('Plant location: ' + url)}`, '_blank', 'noopener,noreferrer')
    update(row, { 'Location Shared': 'yes' }, 'Location marked as shared')
  }
  const saveWeighment = (row, form) => update(row, { ...form, [VS]: 'weighment_completed', [RS]: 'confirmed', 'Weighment Saved At': iso() }, 'Weighment saved')
  const addVehicles = (items, transporter) => {
    if (!transporter) return setError('Choose a transporter for every vehicle.')
    const existing = new Set(data.rows.filter((r) => r.Date === today()).map((r) => norm(r['Vehicle Number'])))
    const duplicates = items.filter((v) => existing.has(norm(v.vehicle))).map((v) => v.vehicle)
    if (duplicates.length && !window.confirm(`Already in today's list: ${duplicates.join(', ')}. Add anyway?`)) return
    run('add', { rows: items.map((v) => ({ Date: today(), 'Vehicle Number': norm(v.vehicle), 'Driver Mobile': v.mobile, 'Driver Name': v.mobile, Transporter: transporter, [VS]: 'registered', [CS]: 'pending', [RS]: 'not_generated' })) })
  }
  const parseBulk = () => bulk.split('\n').map((line) => {
    const cleaned = line.replace(/[\s,-]/g, ''), mobile = cleaned.match(/[6-9]\d{9}/)
    return mobile ? { mobile: mobile[0], vehicle: cleaned.replace(mobile[0], '').replace(/^\+?91/, '') } : null
  }).filter((item) => item && item.vehicle)
  const exportExcel = () => {
    if (!data.rows.length) return setError('No records to export yet.')
    const records = data.rows.map((r) => (toNumber(r[NET]) ? { ...r, 'Correction amount': correctionFee(r) } : r))
    const sheet = XLSX.utils.json_to_sheet(records, { header: EXPORT_COLS }), book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, sheet, 'Dispatch'); XLSX.writeFile(book, `vehicle-dispatch-${today()}.xlsx`)
  }
  
  // Search filter
  const matchesSearch = (row, needle) =>
    !needle ||
    norm(row['Vehicle Number']).includes(norm(needle)) ||
    safe(row['Driver Mobile']).includes(needle) ||
    safe(row.Transporter).toLowerCase().includes(needle)

  // All incomplete vehicles — regardless of date
  const incompleteRows = useMemo(() => {
    const needle = search.toLowerCase().trim()

    return data.rows
      .filter((row) => !isComplete(row))
      .filter((row) => {
        const status = statusOf(row)

        const matchesStatus =
          incompleteFilter === 'all' ||
          (incompleteFilter === 'awaiting' && isAwaitingArrival(row)) ||
          (incompleteFilter === 'arrived' && ['arrived', 'loaded'].includes(status)) ||
          (incompleteFilter === 'rawana' && status === 'rawana_unconfirmed') ||
          (incompleteFilter === 'weighment' && ['rawana_confirmed', 'weighment_completed'].includes(status)) ||
          (incompleteFilter === 'failed' && status === 'rawana_generation_failed') ||
          (incompleteFilter === 'blacklisted' && status === 'blacklisted')

        return matchesStatus && matchesSearch(row, needle)
      })
      .reverse()
  }, [data.rows, search, incompleteFilter])

  // Completed vehicles for selected month
  const completedRows = useMemo(() => {
    const needle = search.toLowerCase().trim()

    return data.rows.filter((row) => {
      const date = dispatchDate(row)

      return (
        isComplete(row) &&
        date.startsWith(completedMonth) &&
        matchesSearch(row, needle)
      )
    })
  }, [data.rows, search, completedMonth])

  // Group completed vehicles by dispatch date
  const completedDateGroups = useMemo(() => {
    const groups = {}

    completedRows.forEach((row) => {
      const date = dispatchDate(row)
      if (!date) return

      if (!groups[date]) groups[date] = []

      groups[date].push(row)
    })

    return Object.entries(groups)
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .map(([date, list]) => {
        const vehicles = [...list].sort((a, b) => safe(a['Vehicle Number']).localeCompare(safe(b['Vehicle Number'])))
        const totals = vehicles.reduce(
          (sum, row) => {
            sum.netDispatch += toNumber(row[NET])
            sum.correction += toNumber(row.Correction)
            sum.loadingReceived += toNumber(row[LOAD])
            sum.correctionFees += correctionFee(row)

            return sum
          },
          {
            netDispatch: 0,
            correction: 0,
            loadingReceived: 0,
            correctionFees: 0,
          }
        )

        return {
          date,
          vehicles,
          count: vehicles.length,
          totals,
        }
      })
  }, [completedRows])

  const todayRows = data.rows.filter((row) => dispatchDate(row) === today())
  const undated = data.rows.filter((row) => isComplete(row) && !dispatchDate(row)).length

  const setting = (key, value) => run('setting', { key, value })

  return <main className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6">
    <PageHead eyebrow="SME TerraCore" title="Vehicle log"><Btn v="soft" size="md" disabled={busy} onClick={() => run('list')}>{busy ? 'Working…' : 'Refresh'}</Btn><Btn v="navy" size="md" onClick={exportExcel}>Export Excel</Btn></PageHead>
    {error && <Err>{error}</Err>}
    <nav className="mb-6 flex gap-1.5 border-b border-[#dfe4ec]">{[['today', 'Today'], ['add', 'Add vehicles'], ['history', 'History']].map(([key, text]) => <button key={key} onClick={() => setTab(key)} className={`-mb-px border-0 border-b-2 bg-transparent px-4 py-2.5 text-[13px] font-bold ${tab === key ? 'border-brand text-[#172334]' : 'border-transparent text-[#788597]'}`}>{text}</button>)}</nav>
    {tab === 'add' ? <div className="grid items-start gap-4 lg:grid-cols-[1.1fr_.9fr]">
      <Panel title="Paste many vehicles" sub="Each line: vehicle number followed by a 10-digit driver mobile number."><textarea className="min-h-[145px] w-full resize-y rounded-[10px] border border-[#dfe5ed] bg-[#fbfcfe] p-3 text-base leading-7 outline-none sm:text-xs" placeholder={'RJ14GA1234 9876543210\nRJ27GB5678 9123456780'} value={bulk} onChange={(e) => setBulk(e.target.value)}/><div className="mt-2.5 flex flex-wrap gap-2"><select className={`${inp} min-w-[170px] flex-1`} value={bulkTransporter} onChange={(e) => setBulkTransporter(e.target.value)}><option value="">Transporter for all</option>{data.transporters.map((t) => <option key={t}>{t}</option>)}</select><Btn v="navy" size="md" onClick={() => { const parsed = parseBulk(); parsed.length ? (addVehicles(parsed, bulkTransporter), setBulk('')) : setError('Could not detect vehicle number and 10-digit mobile numbers.') }}>Add {parseBulk().length || ''} vehicles</Btn></div></Panel>
      <div className="flex flex-col gap-4"><Panel title="Add one vehicle"><div className="flex flex-col gap-3"><label className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Vehicle number<input className={inp} placeholder="RJ14GA1234" value={one.vehicle} onChange={(e) => setOne({ ...one, vehicle: e.target.value })}/></label><label className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Driver mobile<input className={inp} inputMode="tel" placeholder="10 digits" value={one.mobile} onChange={(e) => setOne({ ...one, mobile: e.target.value })}/></label><label className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Transporter<select className={inp} value={one.transporter} onChange={(e) => setOne({ ...one, transporter: e.target.value })}><option value="">Select</option>{data.transporters.map((t) => <option key={t}>{t}</option>)}</select></label><Btn v="navy" size="md" onClick={() => /^[6-9]\d{9}$/.test(one.mobile.replace(/\D/g, '').slice(-10)) && one.vehicle ? (addVehicles([{ vehicle: one.vehicle, mobile: one.mobile.replace(/\D/g, '').slice(-10) }], one.transporter), setOne({ vehicle: '', mobile: '', transporter: one.transporter })) : setError('Enter a vehicle number and valid 10-digit mobile.')}>Add vehicle</Btn></div></Panel><Panel title="Transporters"><div className="flex gap-2"><input className={`${inp} flex-1`} placeholder="New transporter" value={newTransporter} onChange={(e) => setNewTransporter(e.target.value)}/><Btn v="soft" size="md" onClick={() => newTransporter.trim() && (run('transporter', { name: newTransporter.trim() }), setNewTransporter(''))}>Save</Btn></div></Panel></div>
    </div> : <>
      {tab === 'today' && <><StatGrid><Stat label="Vehicles in dispatch flow" value={todayRows.length} tone="dark"/><Stat label="Awaiting arrival" value={todayRows.filter((r) => !isComplete(r) && isAwaitingArrival(r)).length} tone="amber"/><Stat label="Rawana unconfirmed" value={todayRows.filter((r) => !isComplete(r) && statusOf(r) === 'rawana_unconfirmed').length} tone="blue"/><Stat label="Completed" value={todayRows.filter(isComplete).length} tone="green"/></StatGrid>
        <div className="mb-3 grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Plant location link (Google Maps)<input className={inp} placeholder="https://maps.app.goo.gl/…" defaultValue={data.settings.plantLocationUrl} key={data.settings.plantLocationUrl} onBlur={(e) => e.target.value !== (data.settings.plantLocationUrl || '') && setting('plantLocationUrl', e.target.value)}/></label><label className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Central e-Rawana expiry timer (minutes)<input type="number" min="1" className={inp} value={timerMinutes} onChange={(e) => setTimerMinutes(Math.max(1, Number(e.target.value) || 180))} onBlur={() => setting('rawanaTimerMinutes', String(timerMinutes))}/><small className="text-[#697789]">Default: 180 minutes (3 hours)</small></label></div>
      </>}
      
      {/* Search */}
      <div className="mb-3">
        <input
          className={`${inp} w-full`}
          placeholder="Search vehicle, mobile or transporter"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* INCOMPLETE VEHICLES */}
      {tab === 'today' && (
        <>
          <div className="mb-3 flex gap-2 overflow-x-auto pb-2">
            {[
              ['all', 'All Incomplete'],
              ['awaiting', 'Awaiting Arrival'],
              ['arrived', 'Arrived / Loaded'],
              ['rawana', 'Rawana Unconfirmed'],
              ['weighment', 'Weighment'],
              ['failed', 'Rawana Failed'],
              ['blacklisted', 'Blacklisted'],
            ].map(([key, title]) => (
              <button
                key={key}
                onClick={() => setIncompleteFilter(key)}
                className={`shrink-0 rounded-lg border px-3 py-2 text-xs font-bold ${
                  incompleteFilter === key
                    ? 'border-[#173675] bg-[#173675] text-white'
                    : 'border-[#dfe5ed] bg-white text-[#536174]'
                }`}
              >
                {title}
              </button>
            ))}
          </div>

          <p className="mb-3 text-xs text-[#8591a0]">
            {incompleteRows.length} incomplete vehicles
          </p>

          {!incompleteRows.length ? (
            <Empty>No incomplete vehicles found.</Empty>
          ) : (
            <div className="flex flex-col gap-2.5">
              {incompleteRows.map((row) => (
                <VehicleCard
                  key={row.ID}
                  row={row}
                  now={now}
                  pending={pendingIds.includes(row.ID)}
                  timerMinutes={timerMinutes}
                  update={update}
                  shareLocation={shareLocation}
                  saveWeighment={saveWeighment}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* COMPLETED DISPATCHES */}
      {tab === 'history' && (
        <>
          <label className="mb-4 flex flex-col gap-1.5 text-xs font-bold text-[#536174]">
            Select dispatch month
            <input
              type="month"
              className={inp}
              value={completedMonth}
              onChange={(e) => setCompletedMonth(e.target.value)}
            />
          </label>

          <p className="mb-3 text-xs text-[#8591a0]">
            {completedDateGroups.length} dispatch dates ·{' '}
            {completedRows.length} completed vehicles
          </p>

          {undated > 0 && <p className="mb-3 text-xs text-[#a56c15]">{undated} completed record(s) have no readable date in the sheet and are not listed by date.</p>}

          {!completedDateGroups.length ? (
            <Empty>No completed dispatches found for this month.</Empty>
          ) : (
            <div className="flex flex-col gap-3">
              {completedDateGroups.map((group) => (
                <details
                  key={group.date}
                  className="overflow-hidden rounded-xl border border-[#dfe5ed] bg-white shadow-sm"
                >
                  <summary className="cursor-pointer list-none p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-[#172334]">
                          {new Date(
                            `${group.date}T12:00:00`
                          ).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </h3>

                        <p className="mt-1 text-xs text-[#8591a0]">
                          {group.count} vehicles dispatched
                        </p>
                      </div>

                      <span className="text-xl font-bold text-[#536174]">
                        +
                      </span>
                    </div>
                  </summary>

                  {/* DAILY DASHBOARD TOTALS */}
                  <div className="border-t border-[#edf0f4] p-3">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      <div className="col-span-2 rounded-lg bg-[#f1f4fa] p-3 sm:col-span-1">
                        <small className="text-xs text-[#536174]">Vehicles</small>
                        <p className="text-lg font-extrabold text-[#172334]">{group.count}</p>
                      </div>
                      <div className="rounded-lg bg-[#eaf3ff] p-3">
                        <small className="text-xs text-[#3677b7]">
                          Net Dispatch
                        </small>
                        <p className="text-lg font-extrabold text-[#234b86]">
                          {group.totals.netDispatch.toFixed(3)} MT
                        </p>
                      </div>

                      <div className="rounded-lg bg-[#e8f7ef] p-3">
                        <small className="text-xs text-[#16835e]">
                          Loading Received
                        </small>
                        <p className="text-lg font-extrabold text-[#16835e]">
                          ₹{group.totals.loadingReceived.toLocaleString('en-IN')}
                        </p>
                      </div>

                      <div className="rounded-lg bg-[#f4f6f9] p-3">
                        <small className="text-xs text-[#697789]">
                          Correction
                        </small>
                        <p className="text-lg font-extrabold text-[#172334]">
                          {group.totals.correction.toFixed(3)} MT
                        </p>
                      </div>

                      <div className="rounded-lg bg-[#fff2dc] p-3">
                        <small className="text-xs text-[#a56c15]">
                          Correction Fees
                        </small>
                        <p className="text-lg font-extrabold text-[#a56c15]">
                          ₹{Math.round(group.totals.correctionFees).toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>

                    {/* VEHICLES FOR THIS DATE */}
                    <div className="mt-3 flex flex-col gap-2.5">
                      {group.vehicles.map((row) => (
                        <VehicleCard
                          key={row.ID}
                          row={row}
                          now={now}
                          pending={pendingIds.includes(row.ID)}
                          timerMinutes={timerMinutes}
                          update={update}
                          shareLocation={shareLocation}
                          saveWeighment={saveWeighment}
                        />
                      ))}
                    </div>
                  </div>
                </details>
              ))}
            </div>
          )}
        </>
      )}

    </>}
    {notice && <div role={notice.ok ? 'status' : 'alert'} className={`fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-xl ${notice.ok ? 'bg-[#168b68]' : 'bg-brand'}`}><span>{notice.text}</span><button type="button" className="border-0 bg-transparent text-lg leading-none text-white" onClick={() => setNotice(null)} aria-label="Dismiss">×</button></div>}
  </main>
}
