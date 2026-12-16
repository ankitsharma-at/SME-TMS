// The website dashboard. One fixed layout, fed by the public endpoint, so rearranging the main CMS dashboard never changes it.
// Which blocks show is chosen in CMS > Website dashboard.
import { useEffect, useState } from 'react'
import { publicStats, HAS_BACKEND } from '../api'
import { f3 } from '../lib'
import { Stat, StatGrid, Panel } from '../ui.jsx'

export function usePublicStats(refreshKey = 0) {
  const [d, setD] = useState(null), [err, setErr] = useState('')
  useEffect(() => {
    if (!HAS_BACKEND) return
    let live = true
    const go = () => publicStats().then((x) => live && (setD(x), setErr(''))).catch((e) => live && setErr(e.message))
    go(); const i = setInterval(go, 60000)
    return () => { live = false; clearInterval(i) }
  }, [refreshKey])
  return { d, err }
}

function Trend({ rows }) {
  const max = Math.max(1, ...rows.map((x) => x[1]))
  return (
    <div role="img" aria-label="Daily net dispatch bar chart" className="flex h-44 items-end gap-1.5 pt-1.5">
      {rows.map(([day, v]) => (
        <div key={day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[10px] text-[#697789]">{f3(v)}</span>
          <i className="block w-full rounded-t bg-navy" style={{ height: Math.max(4, (v / max) * 100) + '%' }} />
          <small className="text-[10px] text-[#8994a3]">{day.slice(5)}</small>
        </div>
      ))}
    </div>
  )
}
function Materials({ rows }) {
  const max = Math.max(1, ...rows.map((x) => x[1]))
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {rows.map(([name, mt]) => (
        <li key={name}>
          <div className="mb-1 flex justify-between text-xs"><span className="font-semibold text-[#3b475a]">{name}</span><span className="text-[#697789]">{f3(mt)} MT</span></div>
          <div className="h-2 overflow-hidden rounded bg-[#e8ecf2]"><div className="h-full rounded bg-brand" style={{ width: (mt / max) * 100 + '%' }} /></div>
        </li>
      ))}
    </ul>
  )
}

export function WebBoard({ d }) {
  const c = d.cfg || {}, k = d.kpis
  return (
    <div>
      {c.kpis !== false && k && (
        <StatGrid>
          <Stat label="Vehicles today" value={k.vehiclesToday} tone="navy" />
          <Stat label="Dispatched today (MT)" value={f3(k.mtToday)} tone="green" />
          <Stat label="This month (MT)" value={f3(k.mtMonth)} tone="blue" />
          <Stat label="Vehicles this month" value={k.vehiclesMonth} tone="amber" />
        </StatGrid>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {c.trend !== false && d.trend && (
          <Panel title="Daily dispatch (MT)" sub="Latest 14 days with records">
            {d.trend.length ? <Trend rows={d.trend} /> : <p className="text-xs text-[#7d8998]">No weighed dispatch yet.</p>}
          </Panel>
        )}
        {c.materials !== false && d.materials && (
          <Panel title="By material, this month" sub="Net dispatch in MT">
            {d.materials.length ? <Materials rows={d.materials} /> : <p className="text-xs text-[#7d8998]">No records this month yet.</p>}
          </Panel>
        )}
      </div>
    </div>
  )
}

// Home page block: renders nothing if the backend is not configured, hidden in the CMS, or unreachable (the site never shows an error).
export default function LiveFigures() {
  const { d } = usePublicStats()
  if (!d || d.enabled === false) return null
  const t = d.updated ? new Date(d.updated).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''
  return (
    <section id="live" className="mx-auto max-w-[1120px] px-5 pb-6 pt-16">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
        <h2 className="font-display text-[28px] font-extrabold text-navy">{d.cfg?.heading || 'Live from our plant'}</h2>
        {t && <p className="flex items-center gap-2 text-xs text-[#697789]"><i className="size-2 rounded-full bg-[#16a783]" />Updated {t}</p>}
      </div>
      <WebBoard d={d} />
    </section>
  )
}
