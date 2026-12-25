// Shared dispatch rules. The CMS screens and the Excel export all use these, so counts always agree.
// (Apps Script has its own copy of the completion and loading rules: keep the two in step.)
export const VS = 'Vehicle Status', CS = 'Call Status', RS = 'Rawana Status'
export const NET = 'Net Dispatch from mines', WB = 'Net Dispatch (MT) at Weight bridge', LOAD = 'Loading Received'

export function toNumber(value) {
  const n = Number(String(value ?? '').replace(/[₹,\s]/g, ''))
  return Number.isFinite(n) ? n : 0
}

// Complete = BOTH weights/amounts saved and positive. Workflow status is deliberately ignored.
export const isComplete = (row) => toNumber(row[NET]) > 0 && toNumber(row[LOAD]) > 0

// Older records were saved as "new"; blanks and stray casing/spaces are normalised too.
export function statusOf(row) {
  const s = String(row?.[VS] ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (!s || s === 'new') return 'registered'
  return s === 'on_way' ? 'on_the_way' : s
}
// Anything not yet at one of these stages can still be marked Arrived.
const AT_OR_PAST_ARRIVAL = ['arrived', 'loaded', 'rawana_generation_failed', 'rawana_unconfirmed', 'rawana_confirmed', 'weighment_completed', 'blacklisted']
export const isAwaitingArrival = (row) => !AT_OR_PAST_ARRIVAL.includes(statusOf(row))

// yyyy-mm-dd in the device's local time. A UTC timestamp is converted, never just cut off.
export function dateKey(value) {
  const s = String(value ?? '').trim()
  if (!s) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)   // text dates typed into the sheet, Indian order
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-CA')
}
export const dispatchDate = (row) => dateKey(row['Dispatch Date']) || dateKey(row.Date)

export const correctionFee = (row) => (toNumber(row.Correction) !== 0 ? 300 : 0)
