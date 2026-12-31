import { amount, lines, requireValue } from './validation.js'

export async function placeOrder({ run, create }, command) {
  const sale = await create(
    'INSERT INTO orders(order_ref) VALUES($1) RETURNING order_id id',
    command.ref,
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
