import { id, amount } from './validation.js'

export async function receiveDelivery({ create }, command) {
  return create(
    'INSERT INTO receipts(delivery_ref,purchase_item_id,received_qty) VALUES($1,$2,$3) RETURNING receipt_id id',
    command.ref,
    id(command.id),
    amount(command.qty, 3),
  )
}
