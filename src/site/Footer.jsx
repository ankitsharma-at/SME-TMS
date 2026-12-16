import { PHONES, MAILS, tel } from '../lib'
export default function Footer({ dark = false }) {
  return (
    <footer className={dark ? 'mt-10 bg-deep px-5 py-8 text-xs text-[#b8c4df]' : 'mx-auto mt-6 max-w-[1120px] border-t border-[#e1e6ed] px-5 py-6 text-xs text-[#697789]'}>
      <div className="mx-auto grid max-w-[1120px] gap-5 sm:grid-cols-3">
        <div><b className={`block font-display text-sm ${dark ? 'text-white' : 'text-navy'}`}>SME Group</b><span>Mineral trading · Crusher operations · Excavator and transportation</span></div>
        <div className="flex flex-col gap-1">{PHONES.map((n) => <a key={n} href={tel(n)} className="no-underline hover:underline">{n}</a>)}</div>
        <div className="flex flex-col gap-1">{MAILS.map((m) => <a key={m} href={'mailto:' + m} className="no-underline hover:underline">{m}</a>)}</div>
      </div>
      <p className="mx-auto mt-6 max-w-[1120px] text-center opacity-80">© 2026 SME Group · Shreeji Mineral and Earthmovers · SME TerraCore · SME tradeX · Website powered and managed by Ankit Sharma</p>
    </footer>
  )
}
