import express from 'express'
import pg from 'pg'
import { snapshot } from './queries.js'
import { submit, requireValue } from './transactions.js'

pg.types.setTypeParser(20, Number)
pg.types.setTypeParser(1700, Number)
const pool = new pg.Pool({ max: 6, connectionTimeoutMillis: 5000, statement_timeout: 10000 })
pool.on('error', (err) => console.error('PostgreSQL connection error', err.code))
const app = express()
app.disable('x-powered-by')
app.use((req, res, next) => {
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(req.hostname)) return res.sendStatus(403)
  res.set(
    'Content-Security-Policy',
    "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
  )
  next()
})
app.use(express.static('web/dist'))
app.use('/api', express.json({ limit: '64kb' }), (_, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

async function transaction(begin, work) {
  const db = await pool.connect()
  try {
    await db.query(begin)
    const result = await work(db)
    await db.query('COMMIT')
    return result
  } catch (e) {
    await db.query('ROLLBACK')
    throw e
  } finally {
    db.release()
  }
}

app.get('/api/restaurant', async (req, res) => {
  const data = await transaction('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', async (db) => {
    const result = {}
    for (const [key, sql] of Object.entries(snapshot)) result[key] = (await db.query(sql)).rows
    return result
  })
  res.json(data)
})

app.post('/api/:action', async (req, res) => {
  requireValue(
    req.is('application/json') && req.get('X-KitchenPulse') === 'console',
    'Use the restaurant console.',
  )
  const id = await transaction('BEGIN', (db) => submit(db, req.params.action, req.body))
  res.status(201).json({ id })
})

app.use((error, req, res, next) => {
  if (error.status === 400)
    return res.status(400).json({ message: error.type ? 'Invalid request.' : error.message })
  const hints = [
    ['Insufficient stock', 'Insufficient stock. Check inventory or receive a delivery first.'],
    ['duplicate key', 'This name or transaction already exists. Check the list before retrying.'],
    ['exceeds ordered', 'Delivery exceeds the outstanding amount.'],
    ['Pieces must', 'Use whole numbers for pieces.'],
    ['recursive input', 'A batch cannot consume its own output.'],
  ]
  if (!/^2[23]/.test(error.code || '')) {
    console.error('Request failed', error.code)
    return res
      .status(503)
      .json({ message: 'Could not confirm the transaction. Refresh and check the list.' })
  }
  const match = hints.find(([text]) => error.message.includes(text))
  res
    .status(409)
    .json({ message: match?.[1] || 'Check the selected items and quantities. No changes were saved.' })
})
app.listen(8080, '0.0.0.0', () => console.log('KitchenPulse console on port 8080'))
