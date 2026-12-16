import Footer from './Footer.jsx'
const CO = [
  { n: 'Shreeji Mineral and Earthmovers', logo: '/logos/earthmovers.png', t: 'Excavator and transportation work.' },
  { n: 'SME TerraCore', logo: '/logos/terracore.png', t: 'Crusher operations and construction aggregates.' },
  { n: 'SME tradeX', logo: '', t: 'Mineral trading, with minerals, aggregates and exports.' },
]
export default function Home() {
  return (
    <>
      <header className="top"><span>SME Group</span><a className="btn" href="#/cms">SME TerraCore CMS</a></header>
      <main className="home">
        <section className="hero">
          <img src="/logos/group.png" alt="SME Group logo" width="150" height="150" />
          <div><h1>Minerals, aggregates and exports, run on long-term partnerships.</h1>
            <p>SME Group brings mineral trading, crusher operations and earthmoving under one roof.</p></div>
        </section>
        <section className="cos">
          {CO.map((c) => (
            <article key={c.n}>{c.logo ? <img src={c.logo} alt="" height="56" /> : <div className="ph">X</div>}<h2>{c.n}</h2><p>{c.t}</p></article>
          ))}
        </section>
        <section className="founder">
          <h2>Chirag Samdani</h2><small>Founder & Director, SME Group</small>
          <p>Chirag leads SME Group across mineral trading, aggregate supply, crusher operations, grains and exports. His focus is business development, operational excellence and long-term relationships, with reliable partnerships and quality-driven solutions across the industry.</p>
          <p className="areas">Mineral trading · Crusher operations · Construction aggregates · Grains and commodities · Import and export</p>
        </section>
      </main>
      <Footer />
    </>
  )
}
