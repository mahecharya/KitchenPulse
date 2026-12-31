import { name, id, requireValue } from './validation.js'

export async function saveSupplier({ run, create }, command) {
  const label = name(command.name)
  requireValue(
    command.phone == null || (typeof command.phone === 'string' && command.phone.length <= 60),
    'Check the phone number.',
  )
  if (!command.id)
    return create(
      'INSERT INTO suppliers(supplier_name,phone) VALUES($1,$2) RETURNING supplier_id id',
      label,
      command.phone,
    )
  const result = await run(
    'UPDATE suppliers SET supplier_name=$1,phone=$2 WHERE supplier_id=$3',
    label,
    command.phone,
    id(command.id),
  )
  requireValue(result.rowCount, 'Supplier not found.')
  return id(command.id)
}

// Run inside the parent transaction so a failed product never leaves an orphan supplier.
export async function resolveSupplier(db, command) {
  if (command.preferred_supplier === 'new')
    return saveSupplier(db, { name: command.supplierName, phone: command.supplierPhone })
  return command.preferred_supplier ? id(command.preferred_supplier) : null
}
