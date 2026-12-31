import { resolveSupplier } from './saveSupplier.js'
import { id, amount, lines } from './validation.js'

export async function placePurchase({ run, create, stock }, command) {
  const po = await create(
    'INSERT INTO purchases(purchase_ref,supplier_id) VALUES($1,$2) RETURNING purchase_id id',
    command.ref,
    id(
      Object.hasOwn(command, 'preferred_supplier')
        ? await resolveSupplier({ run, create }, command)
        : command.id,
    ),
  )
  for (const line of lines(command)) {
    await stock(line.id, line.qty)
    await run(
      'INSERT INTO purchase_items(purchase_id,ingredient_id,ordered_qty,line_cost_npr) VALUES($1,$2,$3,$4)',
      po,
      line.id,
      line.qty,
      amount(line.cost, 2, true),
    )
  }
  return po
}
