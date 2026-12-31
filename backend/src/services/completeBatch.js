import { id, lines } from './validation.js'

export async function completeBatch({ run, create, stock }, command) {
  await stock(id(command.id), command.expected)
  await stock(command.id, command.qty)
  const batch = await create(
    'INSERT INTO prep_batches(batch_ref,output_ingredient_id,expected_qty) VALUES($1,$2,$3) RETURNING batch_id id',
    command.ref,
    command.id,
    command.expected,
  )
  for (const line of lines(command)) {
    await stock(line.id, line.qty)
    await run(
      'INSERT INTO batch_inputs(batch_id,ingredient_id,quantity) VALUES($1,$2,$3)',
      batch,
      line.id,
      line.qty,
    )
  }
  await run('UPDATE prep_batches SET actual_qty=$1 WHERE batch_id=$2', command.qty, batch)
  return batch
}
