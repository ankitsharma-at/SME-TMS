
import { PHONES, tel } from '../lib'
import { Btn, Phone } from '../ui.jsx'
import Footer from './Footer.jsx'
import LiveFigures from './WebBoard.jsx'

const TradeX = () => (
  <svg viewBox="0 0 150 150" className="size-[150px]" role="img" aria-label="SME tradeX">
    <circle cx="75" cy="75" r="70" fill="#fff" stroke="#d5181f" strokeWidth="5" />
    <g fill="none" stroke="#0b3f91" strokeWidth="4">
      <circle cx="70" cy="80" r="34" />
      <ellipse cx="70" cy="80" rx="15" ry="34" />
      <path d="M36 80h68M70 46v68M42 62h56M42 98h56" />
    </g>
    <path d="M62 98l16-16 10 8 24-26" fill="none" stroke="#d5181f" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M100 58h16v16" fill="none" stroke="#d5181f" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const CO = [
  {
    n: 'Shreeji Mineral and Earthmovers',
    logo: '/logos/earthmovers.png',
    t: 'Excavator and transportation work.',
    tags: ['Mining', 'Earthmoving'],
  },
  {
    n: 'SME TerraCore',
    logo: '/logos/terracore.png',
    t: 'Crusher operations and construction aggregates.',
    tags: ['Minerals', 'Aggregates'],
  },
  {
    n: 'SME tradeX',
    logo: null,
    t: 'Mineral trading, with minerals, aggregates and exports.',
    tags: ['Trading', 'Exports'],
  },
]

const go = (id) =>
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b-[3px] border-navy bg-white px-[max(18px,calc((100vw-1120px)/2))] py-2.5">
        <a href="#/" className="flex items-center gap-2.5 font-display text-lg font-extrabold text-navy no-underline">
          <img src="/logos/group.png" alt="" className="size-[46px]" />
          SME GROUP
        </a>

        <nav className="flex items-center gap-4 sm:gap-5">
          <button onClick={() => go('companies')} className="hidden border-0 bg-transparent text-sm font-semibold text-[#3b475a] sm:block">
            Our companies
          </button>
          <button onClick={() => go('live')} className="hidden border-0 bg-transparent text-sm font-semibold text-[#3b475a] sm:block">
            Live figures
          </button>
          <Btn as="a" v="navy" size="md" href={tel(PHONES[0])} className="!rounded-lg !px-3.5 sm:!px-[18px]">
            <Phone />Call
          </Btn>
          <Btn as="a" v="red" size="md" href="#/cms" className="!rounded-lg !px-3.5 !text-sm sm:!px-[18px]">
            Open CMS
          </Btn>
        </nav>
      </header>

      {/* Hero */}
      <section className="grid items-center gap-10 bg-gradient-to-br from-[#081f52] to-royal px-[max(20px,calc((100vw-1120px)/2))] py-10 text-center text-white md:grid-cols-[1.3fr_.7fr] md:py-[72px] md:text-left">
        <div>
          <h1 className="mb-[18px] font-display text-[clamp(30px,4.6vw,52px)] font-extrabold leading-[1.12] tracking-tight">
            Minerals, aggregates and exports, run on long-term partnerships.
          </h1>
          <p className="mx-auto mb-7 max-w-[520px] text-[17px] leading-relaxed text-[#d5def2] md:mx-0">
            SME Group brings mineral trading, crusher operations and earthmoving under one roof.
          </p>
          <div className="flex flex-wrap justify-center gap-3 md:justify-start">
            <button onClick={() => go('companies')} className="rounded-lg bg-brand px-[18px] py-[11px] text-sm font-bold text-white">
              Our companies
            </button>
            <a href={tel(PHONES[0])} className="inline-flex items-center gap-2 rounded-lg border border-white/50 px-[18px] py-[11px] text-sm font-bold text-white no-underline hover:bg-white/10">
              <Phone />Call us
            </a>
          </div>
        </div>

        <img
          src="/logos/group.png"
          alt="SME Group logo"
          className="order-first mx-auto w-full max-w-[190px] drop-shadow-[0_18px_30px_rgba(0,0,0,.4)] md:order-none md:max-w-[320px]"
        />
      </section>

      {/* Companies */}
      <section id="companies" className="mx-auto max-w-[1120px] px-5 py-16">
        <h2 className="mb-6 font-display text-[28px] font-extrabold text-navy">
          Our companies
        </h2>

        <div className="grid gap-[18px] md:grid-cols-3">
          {CO.map((c) => (
            <article key={c.n} className="flex flex-col items-center rounded-xl border border-[#e3e8f0] border-t-[6px] border-t-navy px-[22px] py-[26px] text-center">
              {c.logo ? (
                <img src={c.logo} alt="" className="size-[150px]" />
              ) : (
                <TradeX />
              )}

              <h3 className="mb-2 mt-[18px] font-display text-[17px] font-extrabold text-navy">
                {c.n}
              </h3>

              <p className="mb-4 flex-1 text-sm leading-relaxed text-[#566377]">
                {c.t}
              </p>

              <ul className="m-0 flex list-none flex-wrap justify-center gap-1.5 p-0">
                {c.tags.map((t) => (
                  <li key={t} className="rounded-full bg-[#fdeeee] px-2.5 py-[5px] text-xs font-bold text-brand">
                    {t}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* Founder */}
      <section className="mx-auto max-w-[1120px] px-5 pb-14">
        <div className="rounded-xl bg-[#f1f4fa] px-6 py-10 md:px-12 md:py-12">
          <h2 className="mb-2 font-display text-[28px] font-extrabold text-navy">
            Chirag Samdani
          </h2>
          <p className="mb-5 text-sm font-semibold text-brand">
            Founder &amp; Director, SME Group
          </p>
          <p className="max-w-[850px] leading-relaxed text-[#566377]">
            Chirag leads SME Group across mineral trading, aggregate supply,
            crusher operations, grains and exports. His focus is business
            development, operational excellence and long-term relationships,
            with reliable partnerships and quality-driven solutions across
            the industry.
          </p>
          <p className="mt-5 text-sm font-semibold leading-relaxed text-navy">
            Mineral trading · Crusher operations · Construction aggregates ·
            Grains and commodities · Import and export
          </p>
        </div>
      </section>

      {/* Live figures */}
      <LiveFigures />

      {/* CMS */}
      <section className="mt-10 flex flex-col items-center justify-center gap-9 bg-[#f1f4fa] px-6 py-14 text-center md:flex-row md:text-left">
        <img src="/logos/terracore.png" alt="" className="size-[200px]" />
        <div className="max-w-[520px]">
          <h2 className="mb-3 font-display text-[28px] font-extrabold text-navy">
            SME TerraCore management system
          </h2>
          <p className="mb-5 leading-relaxed text-[#566377]">
            Managed by SME Group. Log vehicles, call drivers, share the plant
            location and keep the dispatch register, with Excel export.
          </p>
          <Btn as="a" v="red" size="md" href="#/cms" className="!rounded-lg !px-[18px] !py-[11px] !text-sm">
            Open CMS
          </Btn>
        </div>
      
      
   </section>
   <div className="mx-auto max-w-[1120px] px-5 py-6 text-center text-sm text-blue-600"> Website powered and managed by Ankit Sharma</div>
      <Footer dark />
    </div>
  )
}
