import { transaction } from '../config/database.js'
import { stationQueries } from '../repositories/restaurantQueries.js'
import { submit } from '../services/transactions.js'
import { requireValue } from '../services/validation.js'

export async function getRestaurant(req, res) {
  const data = await transaction('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', async (db) => {
    const result = {}
    for (const [key, sql] of Object.entries(stationQueries(req.role)))
      result[key] = (await db.query(sql)).rows
    return result
  })
  res.json(data)
}

export async function postTransaction(req, res) {
  requireValue(
    req.is('application/json') && req.get('X-KitchenPulse') === 'console',
    'Use the restaurant console.',
  )
  const id = await transaction('BEGIN', (db) => submit(db, req.params.action, req.body))
  res.status(201).json({ id })
}
