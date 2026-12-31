import { amount, lines, requireValue } from './validation.js'

export async function placeOrder({ run, create }, command) {
  const sale = await create(
    'INSERT INTO orders(order_ref) VALUES($1) RETURNING order_id id',
    command.ref,
  )
  await run('SELECT lock_inventory()')
  const { service = 'Takeaway', label = 'Walk-in', notes = '' } = command
  requireValue(
    typeof label === 'string' && label.trim() && typeof notes === 'string',
    'Enter a table or pickup name.',
  )
  await run(
    'INSERT INTO kitchen_tickets(order_id,service,label,notes) VALUES($1,$2,$3,$4)',
    sale,
    service,
    label.trim(),
    notes,
  )
  for (const line of lines(command)) {
    amount(line.qty, 0)
    requireValue(line.qty <= 1000, 'Maximum 1000 portions per dish.')
    const current = await run(
      'SELECT 1 FROM menu_items WHERE menu_item_id=$1 AND active AND price_npr=$2 FOR SHARE',
      line.id,
      amount(line.cost, 2),
    )
    requireValue(current.rowCount, 'Price or availability changed. Reopen this order.')
    await run(
      'INSERT INTO order_items(order_id,menu_item_id,portions) VALUES($1,$2,$3)',
      sale,
      line.id,
      line.qty,
    )
  }
  return sale
}
