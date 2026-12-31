const key = 'kp.station'
async function request(path, body) {
  const station = sessionStorage.getItem(key)
  const response = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-KitchenPulse': 'console',
      'X-Station': station || '',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (response.status === 401 && station && station === sessionStorage.getItem(key)) {
    sessionStorage.removeItem(key)
    window.dispatchEvent(new Event('staff-expired'))
  }
  return { ok: response.ok, data: await response.json() }
}
export async function restore() {
  if (!sessionStorage.getItem(key)) return null
  const result = await request('session')
  return result.ok ? result.data.role : null
}
export async function login(role, password) {
  const result = await request('login', { role, password })
  if (!result.ok) throw new Error(result.data.message)
  sessionStorage.setItem(key, result.data.id)
  return result.data.role
}
export async function logout() {
  const result = await request('logout', {})
  if (!result.ok) throw new Error('Sign out failed')
  sessionStorage.removeItem(key)
}
export async function getRestaurant() {
  const result = await request('restaurant')
  if (!result.ok) throw new Error('Restaurant unavailable')
  return result.data
}
export const postTransaction = request
