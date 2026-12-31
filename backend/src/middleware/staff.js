import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { Router } from 'express'

const roles = ['manager', 'pos', 'kitchen']
const digest = (value) => createHash('sha256').update(value).digest()
const credentials = new Map(
  roles.map((role) => {
    const password = process.env['STAFF_' + role.toUpperCase()]
    if (!password || password.length < 12)
      throw new Error('Configure staff passwords through scripts/console.sh')
    return [role, digest(password)]
  }),
)
const sessions = new Map()
const attempts = new Map()
const lifetime = 12 * 60 * 60 * 1000
const cookieOptions = { httpOnly: true, sameSite: 'strict', path: '/api' }
const random = () => randomBytes(24).toString('hex')
export const staff = Router()
staff.post('/login', (req, res) => {
  if (!req.is('application/json') || req.get('X-KitchenPulse') !== 'console') return res.sendStatus(400)
  const { role, password } = req.body ?? {}
  const now = Date.now()
  for (const [id, s] of sessions) if (now >= s.expires) sessions.delete(id)
  for (const [key, a] of attempts) if (now >= a.until) attempts.delete(key)
  const key = req.ip + '-' + (roles.includes(role) ? role : 'unknown')
  const entry = attempts.get(key) ?? { count: 0, until: now + 60000 }
  if (entry.count >= 8)
    return res.status(429).json({ message: 'Too many attempts. Try again in one minute.' })
  if (
    !credentials.has(role) ||
    typeof password !== 'string' ||
    !timingSafeEqual(digest(password), credentials.get(role))
  ) {
    entry.count++
    attempts.set(key, entry)
    return res.status(401).json({ message: 'Check your account and password.' })
  }
  attempts.delete(key)
  // A tab selects its own session. The secret stays in an HttpOnly cookie.
  const id = random(),
    secret = random()
  sessions.set(id, { secret, role, expires: now + lifetime })
  res.cookie('kp_' + id, secret, { ...cookieOptions, maxAge: lifetime }).json({ role, id })
})
staff.use((req, res, next) => {
  const id = req.get('X-Station')
  const s = sessions.get(id)
  if (
    !s ||
    Date.now() >= s.expires ||
    !req.headers.cookie?.split(/;\s*/).includes('kp_' + id + '=' + s.secret)
  )
    return res.status(401).json({ message: 'Please sign in again.' })
  req.role = s.role
  next()
})
staff.get('/session', (req, res) => res.json({ role: req.role }))
staff.post('/logout', (req, res) => {
  const id = req.get('X-Station')
  sessions.delete(id)
  res.clearCookie('kp_' + id, cookieOptions).json({ ok: true })
})
export function authorize(req, res, next) {
  const action = req.params.action
  const destinations =
    req.role === 'pos' ? ['Confirmed', 'Served', 'Completed', 'Cancelled'] : ['Preparing', 'Ready']
  if (
    req.role === 'manager' ||
    (req.role === 'pos' && action === 'order') ||
    (req.role === 'kitchen' && action === 'waste') ||
    (action === 'ticket' && destinations.includes(req.body?.next))
  )
    return next()
  res.status(403).json({ message: 'Your station cannot perform this action.' })
}
