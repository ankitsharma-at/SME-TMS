export const num = (v) => Number(v) || 0
export const f3 = (n) => (Math.round(n * 1000) / 1000).toLocaleString('en-IN')
export const iso = (d) => d.toLocaleDateString('en-CA')
export const today = () => iso(new Date())
export const PHONES = ['94130 56500', '8829833644', '8690769090']
export const MAILS = ['shreeji.karoi@gmail.com', 'sme.terracore@gmail.com']
export const tel = (n) => 'tel:+91' + String(n).replace(/\D/g, '').slice(-10)
