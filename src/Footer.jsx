const PHONES = ['94130 56500', '8829833644', '8690769090']
const MAILS = ['shreeji.karoi@gmail.com', 'sme.terracore@gmail.com']
export default function Footer() {
  return (
    <footer className="foot">
      <div><b>SME Group</b><small>Mineral trading · Crusher operations · Excavator and transportation</small></div>
      <div>{PHONES.map((n) => <a key={n} href={'tel:+91' + n.replace(/\s/g, '')}>{n}</a>)}</div>
      <div>{MAILS.map((m) => <a key={m} href={'mailto:' + m}>{m}</a>)}</div>
      <small className="credit">Website powered and managed by Ankit Sharma</small>
    </footer>
  )
}
