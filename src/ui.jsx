// Small shared pieces so the site and the CMS look like one product (SME Group navy / red).
export const inp = 'h-10 min-w-0 rounded-[9px] border border-[#dfe5ed] bg-white px-3 text-base sm:text-xs text-[#27364a] outline-none focus:border-royal focus:ring-4 focus:ring-royal/15'

const BTN = {
  base: 'inline-flex items-center justify-center gap-1.5 rounded-lg border font-bold whitespace-nowrap no-underline transition-colors disabled:opacity-50 disabled:cursor-wait',
  sm: 'px-2.5 py-2 text-[11px]',
  md: 'px-4 py-2.5 text-xs rounded-[10px]',
  call: 'text-[#2879b8] bg-[#f0f7ff] border-[#dbeaf8] hover:bg-[#e2f0fd]',
  wa: 'text-[#16865d] bg-[#edfaf4] border-[#d9f0e4] hover:bg-[#dff5ea]',
  arrive: 'text-white bg-[#168b68] border-[#168b68] hover:bg-[#127455]',
  ghost: 'text-[#526174] bg-white border-[#e3e8ee] hover:bg-slate-50',
  soft: 'text-[#26364a] bg-[#edf1f6] border-[#e0e6ed] hover:bg-[#e3e9f1]',
  red: 'text-white bg-brand border-brand hover:bg-[#b9141a]',
  navy: 'text-white bg-navy border-navy hover:bg-royal',
  danger: 'text-brand bg-[#fdf0f0] border-[#f2c4c4] hover:bg-[#fbe3e3]',
}
export function Btn({ v = 'ghost', size = 'sm', as: T = 'button', className = '', ...p }) {
  return <T className={`${BTN.base} ${BTN[size]} ${BTN[v]} ${className}`} {...(T === 'button' ? { type: 'button' } : {})} {...p} />
}

export const Phone = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z" /></svg>
)
export const WhatsApp = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /></svg>
)

const TONES = { dark: 'text-[#17283d]', amber: 'text-[#c47c18]', blue: 'text-[#347db8]', green: 'text-[#169b76]', navy: 'text-navy' }
export function Stat({ label, value, tone = 'dark' }) {
  return (
    <div className="flex min-h-[83px] flex-col justify-between rounded-2xl border border-[#e8ecf2] bg-white p-3.5 sm:min-h-[99px] sm:px-5 sm:py-4">
      <span className="text-xs font-semibold text-[#697789]">{label}</span>
      <strong className={`font-display text-2xl font-extrabold sm:text-[28px] ${TONES[tone]}`}>{value}</strong>
    </div>
  )
}
export const StatGrid = ({ children }) => <section className="mb-6 grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-4 lg:[grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">{children}</section>

export const Panel = ({ title, sub, children, className = '' }) => (
  <section className={`rounded-[15px] border border-[#e6eaf0] bg-white p-5 ${className}`}>
    {title && <div className="mb-4"><h2 className="font-display text-base font-extrabold">{title}</h2>{sub && <p className="mt-1 text-[11px] text-[#8994a3]">{sub}</p>}</div>}
    {children}
  </section>
)
export const Empty = ({ children }) => <p className="rounded-2xl border border-dashed border-[#d7dee8] bg-white px-5 py-8 text-center text-xs text-[#7d8998]">{children}</p>
export const Err = ({ children }) => <p role="alert" className="mb-4 rounded-xl border border-[#f2b8b8] bg-[#fdecec] px-4 py-3 text-[13px] text-[#8f1519]">{children}</p>
export const PageHead = ({ eyebrow, title, children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>{eyebrow && <p className="mb-1.5 text-xs font-semibold text-[#788597]">{eyebrow}</p>}<h1 className="font-display text-[25px] font-extrabold tracking-tight sm:text-3xl">{title}</h1></div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
)
export const Chip = ({ className = '', ...p }) => <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold ${className}`} {...p} />
