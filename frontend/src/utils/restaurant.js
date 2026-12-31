export const tz = 'Asia/Kathmandu'
export const fmt = (date, opts) => new Date(date).toLocaleString('en-GB', { timeZone: tz, ...opts })
export const day = (date) => fmt(date, { day: 'numeric', month: 'short', year: 'numeric' })
export const time = (date) =>
  fmt(date, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const num = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 3 })
export const money = (n) => 'Rs. ' + num(n)
export const sum = (rows, f) => rows.reduce((a, b) => a + f(b), 0)
export const low = (i) => i.minimum > 0 && i.available <= i.minimum
export const byId = (list, id) => list.find((v) => v.id === Number(id))
export const units = (i, q = i.qty) => num(q) + ' ' + i.unit
