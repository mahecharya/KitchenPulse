import { name, id, amount, requireValue } from './validation.js'

export async function countStock({ run, create, stock }, command) {
  await stock(id(command.id), command.qty, true)
  await run('SELECT lock_inventory()')
  const current = await run(
    'SELECT 1 FROM inventory_balances WHERE ingredient_id=$1 AND on_hand=$2',
    command.id,
    amount(command.expected, 3, true),
  )
  requireValue(current.rowCount, 'Stock changed. Reopen the count and verify the physical quantity.')
  return create(
    'INSERT INTO stock_counts(count_ref,ingredient_id,counted_qty,counted_by) VALUES($1,$2,$3,$4) RETURNING count_id id',
    command.ref,
    command.id,
    command.qty,
    name(command.name),
  )
}
