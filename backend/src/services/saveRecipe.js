import { resolveSupplier } from './saveSupplier.js'
import { name, id, amount, lines, requireValue } from './validation.js'

export async function saveRecipe({ run, create, stock }, command) {
  amount(command.price, 2)
  let dish
  if (command.id) {
    dish = id(command.id)
    const result = await run(
      'UPDATE menu_items SET price_npr=$1,active=$2 WHERE menu_item_id=$3',
      command.price,
      command.active,
      dish,
    )
    requireValue(result.rowCount, 'Dish not found.')
    await run('DELETE FROM recipes WHERE menu_item_id=$1', dish)
  } else {
    dish = await create(
      'INSERT INTO menu_items(item_name,price_npr,active) VALUES($1,$2,$3) RETURNING menu_item_id id',
      name(command.name),
      command.price,
      command.active ?? true,
    )
  }
  if (command.section)
    await run(
      'UPDATE menu_items SET section=$1,description=$2,photo=$3,choices=$4 WHERE menu_item_id=$5',
      name(command.section),
      command.description || '',
      command.photo || '',
      command.choices || '',
      dish,
    )
  if (Object.hasOwn(command, 'preferred_supplier'))
    await run(
      'UPDATE menu_items SET preferred_supplier=$1 WHERE menu_item_id=$2',
      await resolveSupplier({ run, create }, command),
      dish,
    )
  for (const line of lines(command)) {
    await stock(line.id, line.qty)
    await run(
      'INSERT INTO recipes(menu_item_id,ingredient_id,quantity) VALUES($1,$2,$3)',
      dish,
      line.id,
      line.qty,
    )
  }
  return dish
}
