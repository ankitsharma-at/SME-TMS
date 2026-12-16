import { useEffect, useState } from 'react'
import { call } from '../api'
import { SESSION_ERR } from '../auth'
import { Empty, Err, PageHead, Panel } from '../ui.jsx'
import { MODULES } from './modules.js'

export default function Sources({ token, onAuthError }) {
  const [tabs, setTabs] = useState(null), [err, setErr] = useState('')
  useEffect(() => { call('schema', token).then((d) => setTabs(d.schema)).catch((e) => { setErr(e.message); SESSION_ERR.test(e.message) && onAuthError() }) }, [])
  const used = (n) => MODULES.filter((m) => m.tabs.includes(n)).map((m) => m.label)
  return (
    <main className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6">
      <PageHead eyebrow="Every tab found in the spreadsheet, read by sheet name and header, never by cell position." title="Data sources" />
      {err && <Err>{err}</Err>}{!tabs && !err && <Empty>Reading spreadsheet…</Empty>}
      {tabs && <Panel className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead><tr className="text-left text-xs text-[#697789]">{['Tab', 'Data rows', 'Columns found', 'Used by'].map((h) => <th key={h} className="border-b border-[#e6eaf0] p-2 font-semibold">{h}</th>)}</tr></thead>
          <tbody>{tabs.map((t) => (
            <tr key={t.name} className="align-top"><td className="border-b border-[#f0f2f5] p-2 font-bold">{t.name}</td><td className="border-b border-[#f0f2f5] p-2">{t.rows}</td>
              <td className="border-b border-[#f0f2f5] p-2 text-xs text-[#697789]">{t.headers.join(' · ') || 'No table headers detected'}</td>
              <td className="border-b border-[#f0f2f5] p-2 text-xs">{used(t.name).join(', ') || <span className="rounded-full bg-[#eef1f5] px-2 py-1 text-[10px] font-bold text-[#5d6978]">Not connected yet</span>}</td></tr>
          ))}</tbody>
        </table>
      </Panel>}
    </main>
  )
}
