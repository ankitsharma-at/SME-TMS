import { useEffect, useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { call, EXPORT_COLS } from '../api'
import { SESSION_ERR } from '../auth'
import { today, tel } from '../lib'
import { Btn, Chip, Empty, Err, PageHead, Panel, Phone, Stat, StatGrid, WhatsApp, inp } from '../ui.jsx'

const VS = 'Vehicle Status', CS = 'Call Status', RS = 'Rawana Status'
const norm = (v = '') => String(v).toUpperCase().replace(/[^A-Z0-9]/g, '')
const iso = (mins = 0) => new Date(Date.now() + mins * 60000).toISOString()
const dateISO = () => today()
const safe = (v) => String(v ?? '')
// Backend's add action historically initializes records with status "new".
// Treat it like "registered" so the registered-stage actions are available.
const statusOf = (row) => {
  const status = safe(row?.[VS] || 'registered')
  return status === 'new' ? 'registered' : status
}
const numericValue = (value) => {
  const n = Number(String(value ?? '').replace(/[₹,\s]/g, ''))
  return Number.isFinite(n) ? n : 0
}
// Completion is determined only by saved net dispatch weight AND loading received.
// Rawana/status flags are intentionally not part of this test.
const isCompletedRow = (row) =>
  numericValue(row['Net Dispatch from mines']) > 0 &&
  numericValue(row['Loading Received']) > 0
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

function Weighment({ row, onSave, busy }) {
  const [form, setForm] = useState({
    'Driver Name': row['Driver Name'] || row['Driver Mobile'] || '',
    'Material / Grade': row['Material / Grade'] || '',
    'Net Dispatch (MT) at Weight bridge': row['Net Dispatch (MT) at Weight bridge'] ?? '',
    Correction: row.Correction ?? ''
  })
  const change = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))
  return <div className="mt-3 grid w-full grid-cols-1 gap-2 border-t border-[#edf0f4] pt-3 sm:grid-cols-2 lg:grid-cols-5">
    {Object.keys(form).map((key) => <label key={key} className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">{key}<input className={inp} value={form[key]} onChange={change(key)} /></label>)}
    <div className="flex items-end"><Btn v="navy" size="md" className="w-full" disabled={busy} onClick={() => onSave(row.ID, form)}>Save weighment</Btn></div>
  </div>
}

function VehicleCard({ row, now, busy, plantLocationUrl, timerMinutes, update, shareLocation, saveWeighment, setError }) {
  const status = statusOf(row)
  const isComplete = isCompletedRow(row)
  const callUrl = tel(row['Driver Mobile'])
  const dmgUrl = `https://mines.rajasthan.gov.in/DMG2/Public/eRawannaStatus/${row['Vehicle Number']}`
  const callUpdate = (next) => update(row, { [CS]: next, 'Call Updated At': iso() })
  const mark = (nextStatus, patch = {}) => update(row, { [VS]: nextStatus, ...patch })
  const beginRawana = () => {
    const generatedAt = iso()
    const dispatchDate = dateISO()
    update(row, { [VS]: 'rawana_unconfirmed', [RS]: 'unconfirmed', 'Rawana At': generatedAt, 'Timer (min)': timerMinutes, 'Confirm By': iso(timerMinutes), 'Date': dispatchDate, 'Dispatch Date': dispatchDate, 'Rawana Generation Error': '' })
  }
  const markExpired = () => mark('blacklisted', { [RS]: 'expired', 'Blacklisted At': iso(), 'Blacklist Reason': 'Rawana confirmation expiry' })
  return <article className={`rounded-[14px] border border-l-[5px] border-[#e6eaf0] bg-white p-3 sm:p-4 shadow-sm ${VCHIP[status] ? '' : ''}`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1 basis-60">
        <div className="flex flex-wrap items-center gap-2"><h3 className="font-display text-base font-extrabold tracking-wide text-ink">{row['Vehicle Number']}</h3><Chip className={VCHIP[status] || 'bg-[#eef1f5] text-[#5d6978]'}>{label(status)}</Chip>{row[CS] && <Chip className={row[CS] === 'answered' ? 'bg-[#e8f7f0] text-[#18835e]' : 'bg-[#fff2dc] text-[#a56c15]'}>{label(row[CS])}</Chip>}</div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#8a95a3]"><span><b className="text-[#4d5c6e]">{row.Transporter || 'Transporter not set'}</b></span><span>{row['Driver Name'] || row['Driver Mobile']}</span><span>{row['Driver Mobile']}</span><span>Dispatch: {row['Dispatch Date'] || row.Date || '—'}</span></div>
      </div>
      
      <div className="grid w-full grid-cols-[0.8fr_1fr_1.25fr_44px] items-stretch gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">

        {/* Call */}
        <Btn
          as="a"
          v="call"
          href={callUrl}
          className="!min-w-0 !px-2 sm:!px-3"
        >
          <Phone />
          <span className="text-xs sm:text-sm">Call</span>
        </Btn>

        {/* WhatsApp */}
        <Btn
          v="wa"
          onClick={() => shareLocation(row)}
          className="!min-w-0 !px-2 sm:!px-3"
        >
          <WhatsApp />
          <span className="text-xs sm:text-sm">WhatsApp</span>
        </Btn>

        {/* DMG Rawana */}
        <Btn
          v="soft"
          onClick={() => window.open(dmgUrl, '_blank', 'noopener,noreferrer')}
          className="!min-w-0 !px-2 sm:!px-3"
        >
          <span className="text-xs sm:text-sm">
            <span className="sm:hidden">DMG</span>
            <span className="hidden sm:inline">Check Rawana on DMG</span>
          </span>
        </Btn>

        {/* Always-visible workflow actions; Call Status does not gate progression */}
        {!isComplete && ['registered', 'on_the_way', 'at_transport_office', 'delayed_tomorrow'].includes(status) && (
          <Btn
            v="navy"
            className="!min-w-0 !px-2 sm:!px-3"
            onClick={() => mark('arrived', { 'Arrived At': iso(), 'Arrival Date': dateISO() })}
          >
            <span className="text-xs sm:text-sm">Arrived</span>
          </Btn>
        )}
        {!isComplete && status === 'arrived' && (
          <Btn
            v="navy"
            className="!min-w-0 !px-2 sm:!px-3"
            onClick={() => mark('loaded', { 'Loaded At': iso() })}
          >
            <span className="text-xs sm:text-sm">Mark Loaded</span>
          </Btn>
        )}
        {!isComplete && status === 'loaded' && (
          <Btn
            v="navy"
            className="!min-w-0 !px-2 sm:!px-3"
            onClick={beginRawana}
          >
            <span className="text-xs sm:text-sm">e-Rawana Generated</span>
          </Btn>
        )}
        {!isComplete && status === 'rawana_unconfirmed' && (
          <Btn
            v="navy"
            className="!min-w-0 !px-2 sm:!px-3"
            onClick={() => mark('rawana_confirmed', { [RS]: 'confirmed', 'Rawana Confirmed At': iso() })}
          >
            <span className="text-xs sm:text-sm">Confirm Rawana</span>
          </Btn>
        )}

        {/* Three-dot menu */}
        {!isComplete && (
          <details className="relative">
            <summary
              className="flex h-full min-h-[40px] w-full cursor-pointer list-none items-center justify-center rounded-lg border border-[#dfe5ed] px-2 text-xl font-bold leading-none text-[#536174] hover:bg-slate-50"
              aria-label="More actions"
            >
              ⋮
            </summary>

            <div className="absolute right-0 z-50 mt-2 flex min-w-[220px] flex-col gap-1 rounded-xl border border-[#dfe5ed] bg-white p-2 shadow-xl">
              {status === 'registered' && (
                <>
                  <button className="rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50" onClick={() => mark('on_the_way', { 'Arrival Estimate': 'today' })}>
                    Set: On the way
                  </button>
                  <button className="rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50" onClick={() => mark('at_transport_office')}>
                    Set: At transport office
                  </button>
                  <button className="rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50" onClick={() => mark('delayed_tomorrow', { 'Expected Arrival Date': iso().slice(0, 10) })}>
                    Delayed — arrives tomorrow
                  </button>
                </>
              )}

              {(status === 'on_the_way' || status === 'at_transport_office' || status === 'delayed_tomorrow') && (
                <button className="rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50" onClick={() => mark('arrived', { 'Arrived At': iso(), 'Arrival Date': dateISO() })}>
                  Mark arrived at mines
                </button>
              )}

              {status === 'arrived' && (
                <button className="rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50" onClick={() => mark('loaded', { 'Loaded At': iso() })}>
                  Mark loaded
                </button>
              )}

              {status === 'loaded' && (
                <>
                  <button className="rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50" onClick={beginRawana}>
                    Mark e-Rawana generated
                  </button>
                  <button className="rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50" onClick={() => mark('rawana_generation_failed', { [RS]: 'generation_failed', 'Rawana Generation Error': 'GPS / DMG site issue' })}>
                    e-Rawana generation failed
                  </button>
                </>
              )}

              {status === 'rawana_generation_failed' && (
                <>
                  <button className="rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50" onClick={() => mark('loaded', { [RS]: 'not_generated' })}>
                    Retry Rawana generation
                  </button>
                  <button className="rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50" onClick={() => setError('Resolve the GPS/DMG issue, then retry Rawana generation.')}>
                    View failure note
                  </button>
                </>
              )}

              {status === 'rawana_unconfirmed' && (
                <button className="rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50" onClick={() => mark('rawana_confirmed', { [RS]: 'confirmed', 'Rawana Confirmed At': iso() })}>
                  Confirm Rawana at weighbridge
                </button>
              )}

              {status === 'rawana_confirmed' && (
                <button className="rounded-md px-3 py-3 text-left text-sm hover:bg-slate-50" onClick={() => setError('Enter the weighbridge net weight and correction in the weighment form below.')}>
                  Enter weighment
                </button>
              )}

              <button
                className="rounded-md px-3 py-3 text-left text-sm text-red-600 hover:bg-red-50"
                onClick={() => window.confirm(`Delete ${row['Vehicle Number']}? This cannot be undone.`) && update(row, { __action: 'delete' })}
              >
                Delete vehicle
              </button>
            </div>
          </details>
        )}
      </div>

    </div>
    {status === 'rawana_unconfirmed' && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#fff5f4] p-3"><div><b className="text-sm text-brand">e-Rawana unconfirmed</b><p className="text-xs text-[#697789]">Expiry: {row['Confirm By'] ? new Date(row['Confirm By']).toLocaleString() : '—'}</p></div><Countdown row={row} now={now}/>{expiry(row) <= now && <Btn v="red" onClick={markExpired}>Blacklist expired vehicle</Btn>}</div>}
    {status === 'rawana_generation_failed' && <p className="mt-3 rounded-lg bg-[#fff2dc] p-3 text-sm text-[#a56c15]">e-Rawana generation failed: {row['Rawana Generation Error'] || 'GPS / DMG site issue'}. Vehicle is not blacklisted; retry after resolving.</p>}
    {status === 'blacklisted' && <p className="mt-3 rounded-lg bg-[#fdeeee] p-3 text-sm text-brand">Blacklisted at {row['Blacklisted At'] ? new Date(row['Blacklisted At']).toLocaleString() : 'expiry'}. {row['Blacklist Reason'] || ''}</p>}
    {isComplete && <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#edf0f4] pt-3"><div><small className="text-xs text-[#697789]">Net dispatch</small><p className="font-display text-xl font-extrabold">{row['Net Dispatch from mines'] || row['Net Dispatch (MT) at Weight bridge'] || '—'} MT</p></div><div><small className="text-xs text-[#697789]">Correction</small><p className="font-display text-xl font-extrabold">{row.Correction || '0'} MT</p></div><div><small className="text-xs text-[#697789]">Correction fee</small><p className="font-bold">₹{row['Correction amount'] ?? '—'}</p></div><div><small className="text-xs text-[#697789]">Loading received</small><p className="font-bold">₹{row['Loading Received'] ?? '—'}</p></div></div>}
    {status === 'rawana_confirmed' && <Weighment row={row} busy={busy} onSave={saveWeighment}/>}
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
const [completedMonth, setCompletedMonth] = useState(
  new Date().toISOString().slice(0, 7)
)

  const run = async (action, payload = {}) => {
    setBusy(true); setError('')
    try { const result = await call(action, token, payload); setData(result); setLoaded(true); return result }
    catch (e) { setError(e.message); if (SESSION_ERR.test(e.message)) onAuthError(); return null }
    finally { setBusy(false) }
  }
  useEffect(() => { if (token) run('list') }, [token])
  useEffect(() => { const interval = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(interval) }, [])
  useEffect(() => { setTimerMinutes(Number(data.settings.rawanaTimerMinutes || 180)) }, [data.settings.rawanaTimerMinutes])

  // Opportunistically persist expiry when the page is open. For guaranteed server-side expiry while closed,
  // the Apps Script backend should also evaluate Confirm By during list/periodic trigger processing.
  useEffect(() => {
    data.rows.forEach((row) => {
      if (row[VS] === 'rawana_unconfirmed' && expiry(row) <= now && !expiredHandled.current.has(row.ID)) {
        expiredHandled.current.add(row.ID)
        run('update', { id: row.ID, patch: { [VS]: 'blacklisted', [RS]: 'expired', 'Blacklisted At': iso(), 'Blacklist Reason': 'Rawana confirmation expiry' } })
      }
    })
  }, [data.rows, now])

  const update = (row, patch) => {
    if (patch.__action === 'delete') return run('delete', { id: row.ID })
    return run('update', { id: row.ID, patch })
  }
  const shareLocation = (row) => {
    const url = data.settings.plantLocationUrl
    if (!url) return setError('Set the plant location link first in the Today dashboard.')
    window.open(`https://wa.me/91${row['Driver Mobile']}?text=${encodeURIComponent('Plant location: ' + url)}`, '_blank', 'noopener,noreferrer')
    update(row, { 'Location Shared': 'yes' })
  }
  const saveWeighment = (id, form) => run('update', { id, patch: { ...form, [VS]: 'weighment_completed', [RS]: 'confirmed', 'Weighment Saved At': iso() } })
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
    const sheet = XLSX.utils.json_to_sheet(data.rows, { header: EXPORT_COLS }), book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, sheet, 'Dispatch'); XLSX.writeFile(book, `vehicle-dispatch-${today()}.xlsx`)
  }
  
  // Search filter
  const matchesSearch = (row, needle) =>
    !needle ||
    norm(row['Vehicle Number']).includes(norm(needle)) ||
    safe(row['Driver Mobile']).includes(needle) ||
    safe(row.Transporter).toLowerCase().includes(needle)

  const toNumber = numericValue

  const getDispatchDate = (row) =>
    safe(row['Dispatch Date'] || row['Date']).slice(0, 10)

  // All incomplete vehicles — regardless of date
  const incompleteRows = useMemo(() => {
    const needle = search.toLowerCase().trim()

    return data.rows
      .filter((row) => !isCompletedRow(row))
      .filter((row) => {
        const status = statusOf(row)

        const matchesStatus =
          incompleteFilter === 'all' ||
          (incompleteFilter === 'awaiting' &&
            ['registered', 'on_the_way', 'at_transport_office', 'delayed_tomorrow'].includes(status)) ||
          (incompleteFilter === 'arrived' &&
            ['arrived', 'loaded'].includes(status)) ||
          (incompleteFilter === 'rawana' &&
            status === 'rawana_unconfirmed') ||
          (incompleteFilter === 'failed' &&
            status === 'rawana_generation_failed') ||
          (incompleteFilter === 'blacklisted' &&
            status === 'blacklisted')

        return matchesStatus && matchesSearch(row, needle)
      })
      .reverse()
  }, [data.rows, search, incompleteFilter])

  // Completed vehicles for selected month
  const completedRows = useMemo(() => {
    const needle = search.toLowerCase().trim()

    return data.rows.filter((row) => {
      const date = getDispatchDate(row)

      return (
        isCompletedRow(row) &&
        date.startsWith(completedMonth) &&
        matchesSearch(row, needle)
      )
    })
  }, [data.rows, search, completedMonth])

  // Group completed vehicles by dispatch date
  const completedDateGroups = useMemo(() => {
    const groups = {}

    completedRows.forEach((row) => {
      const date = getDispatchDate(row)
      if (!date) return

      if (!groups[date]) groups[date] = []

      groups[date].push(row)
    })

    return Object.entries(groups)
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .map(([date, vehicles]) => {
        const totals = vehicles.reduce(
          (sum, row) => {
            sum.netDispatch += toNumber(
              row['Net Dispatch from mines'] ??
              row['Net Dispatch (MT) at Weight bridge']
            )

            sum.correction += toNumber(row.Correction)

            sum.loadingReceived += toNumber(row['Loading Received'])

            sum.correctionFees += toNumber(row['Correction amount'])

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

  const todayRows = data.rows.filter(
    (row) => getDispatchDate(row) === today()
  )

  const setting = (key, value) => run('setting', { key, value })

  return <main className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6">
    <PageHead eyebrow="SME TerraCore" title="Vehicle log"><Btn v="soft" size="md" disabled={busy} onClick={() => run('list')}>{busy ? 'Working…' : 'Refresh'}</Btn><Btn v="navy" size="md" onClick={exportExcel}>Export Excel</Btn></PageHead>
    {error && <Err>{error}</Err>}
    <nav className="mb-6 flex gap-1.5 border-b border-[#dfe4ec]">{[['today', 'Today'], ['add', 'Add vehicles'], ['history', 'History']].map(([key, text]) => <button key={key} onClick={() => setTab(key)} className={`-mb-px border-0 border-b-2 bg-transparent px-4 py-2.5 text-[13px] font-bold ${tab === key ? 'border-brand text-[#172334]' : 'border-transparent text-[#788597]'}`}>{text}</button>)}</nav>
    {tab === 'add' ? <div className="grid items-start gap-4 lg:grid-cols-[1.1fr_.9fr]">
      <Panel title="Paste many vehicles" sub="Each line: vehicle number followed by a 10-digit driver mobile number."><textarea className="min-h-[145px] w-full resize-y rounded-[10px] border border-[#dfe5ed] bg-[#fbfcfe] p-3 text-base leading-7 outline-none sm:text-xs" placeholder={'RJ14GA1234 9876543210\nRJ27GB5678 9123456780'} value={bulk} onChange={(e) => setBulk(e.target.value)}/><div className="mt-2.5 flex flex-wrap gap-2"><select className={`${inp} min-w-[170px] flex-1`} value={bulkTransporter} onChange={(e) => setBulkTransporter(e.target.value)}><option value="">Transporter for all</option>{data.transporters.map((t) => <option key={t}>{t}</option>)}</select><Btn v="navy" size="md" onClick={() => { const parsed = parseBulk(); parsed.length ? (addVehicles(parsed, bulkTransporter), setBulk('')) : setError('Could not detect vehicle number and 10-digit mobile numbers.') }}>Add {parseBulk().length || ''} vehicles</Btn></div></Panel>
      <div className="flex flex-col gap-4"><Panel title="Add one vehicle"><div className="flex flex-col gap-3"><label className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Vehicle number<input className={inp} placeholder="RJ14GA1234" value={one.vehicle} onChange={(e) => setOne({ ...one, vehicle: e.target.value })}/></label><label className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Driver mobile<input className={inp} inputMode="tel" placeholder="10 digits" value={one.mobile} onChange={(e) => setOne({ ...one, mobile: e.target.value })}/></label><label className="flex flex-col gap-1.5 text-[11px] font-bold text-[#536174]">Transporter<select className={inp} value={one.transporter} onChange={(e) => setOne({ ...one, transporter: e.target.value })}><option value="">Select</option>{data.transporters.map((t) => <option key={t}>{t}</option>)}</select></label><Btn v="navy" size="md" onClick={() => /^[6-9]\d{9}$/.test(one.mobile.replace(/\D/g, '').slice(-10)) && one.vehicle ? (addVehicles([{ vehicle: one.vehicle, mobile: one.mobile.replace(/\D/g, '').slice(-10) }], one.transporter), setOne({ vehicle: '', mobile: '', transporter: one.transporter })) : setError('Enter a vehicle number and valid 10-digit mobile.')}>Add vehicle</Btn></div></Panel><Panel title="Transporters"><div className="flex gap-2"><input className={`${inp} flex-1`} placeholder="New transporter" value={newTransporter} onChange={(e) => setNewTransporter(e.target.value)}/><Btn v="soft" size="md" onClick={() => newTransporter.trim() && (run('transporter', { name: newTransporter.trim() }), setNewTransporter(''))}>Save</Btn></div></Panel></div>
    </div> : <>
      {tab === 'today' && <><StatGrid><Stat label="Vehicles in dispatch flow" value={todayRows.length} tone="dark"/><Stat label="Awaiting arrival" value={todayRows.filter((r) => ['registered', 'on_the_way', 'at_transport_office', 'delayed_tomorrow'].includes(statusOf(r))).length} tone="amber"/><Stat label="Rawana unconfirmed" value={todayRows.filter((r) => r[VS] === 'rawana_unconfirmed').length} tone="blue"/><Stat label="Completed" value={todayRows.filter(isCompletedRow).length} tone="green"/></StatGrid>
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
                  busy={busy}
                  plantLocationUrl={data.settings.plantLocationUrl}
                  timerMinutes={timerMinutes}
                  update={update}
                  shareLocation={shareLocation}
                  saveWeighment={saveWeighment}
                  setError={setError}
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
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="rounded-lg bg-[#eaf3ff] p-3">
                        <small className="text-xs text-[#3677b7]">
                          Net Dispatch
                        </small>
                        <p className="text-lg font-extrabold text-[#234b86]">
                          {group.totals.netDispatch.toFixed(2)} MT
                        </p>
                      </div>

                      <div className="rounded-lg bg-[#e8f7ef] p-3">
                        <small className="text-xs text-[#16835e]">
                          Loading Received
                        </small>
                        <p className="text-lg font-extrabold text-[#16835e]">
                          ₹{Math.round(group.totals.loadingReceived).toLocaleString('en-IN')}
                        </p>
                      </div>

                      <div className="rounded-lg bg-[#f4f6f9] p-3">
                        <small className="text-xs text-[#697789]">
                          Correction
                        </small>
                        <p className="text-lg font-extrabold text-[#172334]">
                          {group.totals.correction.toFixed(2)} MT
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
                          busy={busy}
                          plantLocationUrl={data.settings.plantLocationUrl}
                          timerMinutes={timerMinutes}
                          update={update}
                          shareLocation={shareLocation}
                          saveWeighment={saveWeighment}
                          setError={setError}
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
  </main>
}
