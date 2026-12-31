import { id, amount, requireValue } from './validation.js'
import { saveSupplier, resolveSupplier } from './saveSupplier.js'
import { placePurchase } from './placePurchase.js'
import { receiveDelivery } from './receiveDelivery.js'
import { saveRecipe } from './saveRecipe.js'
import { placeOrder } from './placeOrder.js'
import { completeBatch } from './completeBatch.js'
import { recordWaste } from './recordWaste.js'
import { countStock } from './countStock.js'

const handlers = new Map([
  [
    'ingredient',
    async ({ run, create }, c) => {
      amount(c.minimum, 3, true)
      const supplier = await resolveSupplier({ run, create }, c)
      if (c.id) {
        const result = await run(
          'UPDATE ingredients SET threshold=$1,preferred_supplier=CASE WHEN $3 THEN $4 ELSE preferred_supplier END WHERE ingredient_id=$2',
          c.minimum,
          id(c.id),
          Object.hasOwn(c, 'preferred_supplier'),
          supplier,
        )
        requireValue(result.rowCount, 'Ingredient not found.')
        return id(c.id)
      }
      requireValue(
        typeof c.name === 'string' && c.name.trim() && ['g', 'ml', 'piece'].includes(c.unit),
        'Check ingredient details.',
      )
      return create(
        'INSERT INTO ingredients(ingredient_name,category_id,base_unit,threshold,preferred_supplier) VALUES($1,$2,$3,$4,$5) RETURNING ingredient_id id',
        c.name.trim(),
        id(c.category),
        c.unit,
        c.minimum,
        supplier,
      )
    },
  ],
  ['supplier', saveSupplier],
  ['purchase', placePurchase],
  ['receipt', receiveDelivery],
  ['recipe', saveRecipe],
  ['order', placeOrder],
  [
    'ticket',
    async ({ run }, command) => {
      const next = command.next
      requireValue(
        ['Confirmed', 'Preparing', 'Ready', 'Served', 'Completed', 'Cancelled'].includes(next),
        'Invalid status.',
      )
      await run('SELECT lock_inventory()')
      requireValue(next, 'Invalid ticket state.')
      const result = await run(
        'UPDATE kitchen_tickets SET status=$1, updated_at=now() WHERE order_id=$2 AND status=$3',
        next,
        id(command.id),
        command.status,
      )
      requireValue(result.rowCount, 'Ticket already changed. Refresh and check its status.')
      return command.id
    },
  ],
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
