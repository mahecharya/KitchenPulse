export async function getRestaurant() {
  const res = await fetch('/api/restaurant')
  if (!res.ok) throw new Error('Restaurant unavailable')
  return res.json()
}
export async function postTransaction(type, command) {
  const res = await fetch('/api/' + type, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-KitchenPulse': 'console' },
    body: JSON.stringify(command),
  })

  return { ok: res.ok, data: await res.json() }
}
