// Main CMS dashboard. Free to rearrange: the public website has its own dashboard (Website dashboard) and is not affected.
import { useEffect, useMemo, useState } from 'react'
import { call } from '../api'
import { SESSION_ERR } from '../auth'
import { num, f3, iso } from '../lib'
import { Btn, Chip, Empty, Err, PageHead, Panel, Stat, StatGrid, inp } from '../ui.jsx'

const PERIODS = [['today', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['all', 'All time']]
const NET = 'Net Dispatch from mines', WB = 'Net Dispatch (MT) at Weight bridge', VS = 'Vehicle Status', CS = 'Call Status'

function group(rows, key) {
  const m = new Map()
  rows.forEach((r) => { const k = String(r[key] || '').trim() || 'Not entered'; const g = m.get(k) || { k, v: 0, mt: 0 }; g.v++; g.mt += num(r[NET] || r[WB]); m.set(k, g) })
  return [...m.values()].sort((a, b) => b.mt - a.mt || b.v - a.v)
}
function Table({ title, rows, label }) {
  return (
    <Panel title={title}>
      {!rows.length ? <p className="text-xs text-[#7d8998]">No records in this period.</p> :
        <table className="w-full border-collapse text-sm"><thead><tr className="text-left text-xs text-[#697789]"><th className="p-1.5 font-semibold">{label}</th><th className="p-1.5 font-semibold">Vehicles</th><th className="p-1.5 font-semibold">Net MT</th></tr></thead>
          <tbody>{rows.map((g) => <tr key={g.k}><td className="border-t border-[#f0f2f5] p-1.5">{g.k}</td><td className="border-t border-[#f0f2f5] p-1.5">{g.v}</td><td className="border-t border-[#f0f2f5] p-1.5">{f3(g.mt)}</td></tr>)}</tbody></table>}
    </Panel>
  )
}

export default function Dashboard({ token, onAuthError }) {
  const [rows, setRows] = useState(null), [err, setErr] = useState(''), [per, setPer] = useState('today'), [now, setNow] = useState(Date.now())
  const load = () => call('list', token).then((d) => setRows(d.rows)).catch((e) => { setErr(e.message); SESSION_ERR.test(e.message) && onAuthError() })
  useEffect(() => { load(); const i = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(i) }, [])

  const { cur, alerts, pipe, trend } = useMemo(() => {
    const all = rows || [], t = iso(new Date()), from = per === 'all' ? '' : per === 'today' ? t : iso(new Date(Date.now() - (+per - 1) * 864e5))
    const cur = all.filter((r) => !from || r.Date >= from)
    const od = all.filter((r) => r[VS] === 'rawana' && r['Confirm By'] && new Date(r['Confirm By']).getTime() < now)
    const fu = all.filter((r) => r[CS] === 'no_answer' && r['Next Follow-up'] && new Date(r['Next Follow-up']).getTime() <= now && r[VS] !== 'arrived')
    const nw = all.filter((r) => r[VS] === 'arrived' && (r[WB] === '' || r[WB] === null))
    const pipe = ['new', 'rawana', 'on_way', 'arrived'].map((s) => [s, cur.filter((r) => r[VS] === s).length])
    const days = {}; all.forEach((r) => { if (r.Date) days[r.Date] = (days[r.Date] || 0) + num(r[NET] || r[WB]) })
    const trend = Object.keys(days).sort().slice(-14).map((d) => [d, days[d]])
    return { cur, alerts: [['Rawana confirmation overdue', od], ['Follow-up call due', fu], ['Arrived, weighment not entered', nw]], pipe, trend }
  }, [rows, per, now])

  const sum = (k) => cur.reduce((a, r) => a + num(r[k]), 0), max = Math.max(1, ...trend.map((x) => x[1]))
  const kpis = [['Vehicles', cur.length, 'navy'], ['Net dispatch from mines (MT)', f3(sum(NET)), 'green'], ['Net at weighbridge (MT)', f3(sum(WB)), 'blue'], ['Loading Received', f3(sum('Loading Received')), 'amber'], ['Correction amount', f3(sum('Correction amount')), 'dark']]

  return (
    <main className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6">
      <PageHead eyebrow="SME TerraCore" title="Dashboard">
        <select className={inp} value={per} onChange={(e) => setPer(e.target.value)} aria-label="Period">{PERIODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <Btn v="soft" size="md" onClick={load}>Refresh</Btn>
      </PageHead>
      {err && <Err>{err}</Err>}{!rows && !err && <Empty>Loading dispatch data…</Empty>}
      {rows && <>
        <StatGrid>{kpis.map(([l, n, t]) => <Stat key={l} label={l} value={n} tone={t} />)}</StatGrid>
        <Panel title="Alerts" className="mb-4">
          {alerts.every(([, l]) => !l.length) ? <p className="text-xs text-[#7d8998]">Nothing needs attention.</p> :
            alerts.filter(([, l]) => l.length).map(([t, l]) => <p key={t} className="my-2 flex flex-wrap items-center gap-2 text-sm"><Chip className="bg-[#fff0ed] text-[#bf5a45]">{l.length}</Chip>{t}: <b>{l.map((r) => r['Vehicle Number']).join(', ')}</b></p>)}
        </Panel>
        <Panel title="Vehicle pipeline" className="mb-4"><div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">{pipe.map(([s, n]) => <Stat key={s} label={s.replace('_', ' ')} value={n} tone="navy" />)}</div></Panel>
        <Panel title="Daily net dispatch (MT)" sub="Latest 14 days with records" className="mb-4">
          {!trend.length ? <p className="text-xs text-[#7d8998]">No weighed dispatch yet.</p> :
            <div role="img" aria-label="Daily net dispatch bar chart" className="flex h-44 items-end gap-1.5 pt-1.5">{trend.map(([d, v]) => (
              <div key={d} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"><span className="text-[10px] text-[#697789]">{f3(v)}</span><i className="block w-full rounded-t bg-navy" style={{ height: Math.max(4, v / max * 100) + '%' }} /><small className="text-[10px] text-[#8994a3]">{d.slice(5)}</small></div>))}</div>}
        </Panel>
        <div className="grid gap-4 md:grid-cols-2"><Table title="Material / grade-wise" label="Material / Grade" rows={group(cur, 'Material / Grade')} /><Table title="Transporter-wise" label="Transporter" rows={group(cur, 'Transporter')} /></div>
      </>}
    </main>
  )
}
