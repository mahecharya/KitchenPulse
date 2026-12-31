import { id } from './validation.js'

export async function recordWaste({ create, stock }, command) {
  await stock(id(command.id), command.qty)
  return create(
    'INSERT INTO waste_logs(waste_ref,ingredient_id,quantity,reason,notes) VALUES($1,$2,$3,$4,$5) RETURNING waste_id id',
    command.ref,
    command.id,
    command.qty,
    command.reason,
    command.notes,
  )
}
