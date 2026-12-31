import { id, amount, requireValue } from './validation.js'
import { saveSupplier } from './saveSupplier.js'
import { placePurchase } from './placePurchase.js'
import { receiveDelivery } from './receiveDelivery.js'
import { saveRecipe } from './saveRecipe.js'
import { placeOrder } from './placeOrder.js'
import { completeBatch } from './completeBatch.js'
import { recordWaste } from './recordWaste.js'
import { countStock } from './countStock.js'

const handlers = new Map([
  ['supplier', saveSupplier],
  ['purchase', placePurchase],
  ['receipt', receiveDelivery],
  ['recipe', saveRecipe],
  ['order', placeOrder],
  ['batch', completeBatch],
  ['waste', recordWaste],
  ['count', countStock],
])

// The caller owns the transaction. PostgreSQL posts movements with the source rows.
export async function submit(db, action, command) {
  requireValue(
    typeof command?.ref === 'string' && /^[a-f0-9-]{36}$/.test(command.ref),
    'Missing transaction reference.',
  )
  const run = (sql, ...params) => db.query(sql, params)
  async function create(sql, ...params) {
    return (await run(sql, ...params)).rows[0].id
  }
  async function stock(key, n, zero = false) {
    amount(n, 3, zero)
    if (!Number.isInteger(Number(n))) {
      const pieces = await run(
        "SELECT 1 FROM ingredients WHERE ingredient_id=$1 AND base_unit='piece'",
        id(key),
      )
      requireValue(!pieces.rowCount, 'Use whole numbers for pieces.')
    }
  }

  const handler = handlers.get(action)
  requireValue(handler, 'Unknown operation.')
  return handler({ run, create, stock }, command)
}
