export function requireValue(ok, message) {
  if (!ok) throw Object.assign(new Error(message), { status: 400 })
}
export function name(s) {
  requireValue(
    typeof s === 'string' && s.trim().length && s.length <= 100,
    'Enter a name up to 100 characters.',
  )
  return s.trim()
}
export function amount(n, scale, zero = false) {
  requireValue(
    ['number', 'string'].includes(typeof n) &&
      /^\d{1,10}(\.\d+)?$/.test(String(n)) &&
      (String(n).split('.')[1]?.length ?? 0) <= scale &&
      (zero || Number(n) > 0),
    'Check quantities and prices. Use positive quantities, up to three decimals for stock and two for rupees.',
  )
  return String(n)
}
export function id(n) {
  requireValue(
    ['string', 'number'].includes(typeof n) &&
      Number.isSafeInteger(Number(n)) &&
      Number(n) > 0 &&
      /^\d+$/.test(String(n)),
    'Select an item.',
  )
  return Number(n)
}
export function lines(command) {
  requireValue(
    Array.isArray(command.lines) && command.lines.length > 0 && command.lines.length <= 100,
    'Add between 1 and 100 items.',
  )
  const seen = new Set()
  for (const line of command.lines) {
    const key = id(line?.id)
    requireValue(!seen.has(key), 'Choose each item only once.')
    seen.add(key)
  }
  return command.lines
}
