export function requireValue(ok, message) {
  if (!ok) throw Object.assign(new Error(message), { status: 400 })
}
function name(s) {
  requireValue(
    typeof s === 'string' && s.trim().length && s.length <= 100,
    'Enter a name up to 100 characters.',
  )
  return s.trim()
}
function amount(n, scale, zero = false) {
  requireValue(
    ['number', 'string'].includes(typeof n) &&
      /^\d{1,10}(\.\d+)?$/.test(String(n)) &&
      (String(n).split('.')[1]?.length ?? 0) <= scale &&
      (zero || Number(n) > 0),
    'Check quantities and prices. Use positive quantities, up to three decimals for stock and two for rupees.',
  )
  return String(n)
}
function id(n) {
  requireValue(
    ['string', 'number'].includes(typeof n) &&
      Number.isSafeInteger(Number(n)) &&
      Number(n) > 0 &&
      /^\d+$/.test(String(n)),
    'Select an item.',
  )
  return Number(n)
}
function lines(c) {
  requireValue(
    Array.isArray(c.lines) && c.lines.length > 0 && c.lines.length <= 100,
    'Add between 1 and 100 items.',
  )
  const seen = new Set()
  for (const l of c.lines) {
    const key = id(l?.id)
    requireValue(!seen.has(key), 'Choose each item only once.')
    seen.add(key)
  }
  return c.lines
}

// The caller owns the transaction. PostgreSQL posts movements with the source rows.
export async function submit(db, action, c) {
  requireValue(
    typeof c?.ref === 'string' && /^[a-f0-9-]{36}$/.test(c.ref),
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
  switch (action) {
    case 'supplier': {
      const label = name(c.name)
      requireValue(
        c.phone == null || (typeof c.phone === 'string' && c.phone.length <= 60),
        'Check the phone number.',
      )
      if (!c.id)
        return create(
          'INSERT INTO suppliers(supplier_name,phone) VALUES($1,$2) RETURNING supplier_id id',
          label,
          c.phone,
        )
      const result = await run(
        'UPDATE suppliers SET supplier_name=$1,phone=$2 WHERE supplier_id=$3',
        label,
        c.phone,
        id(c.id),
      )
      requireValue(result.rowCount, 'Supplier not found.')
      return id(c.id)
    }
    case 'purchase': {
      const po = await create(
        'INSERT INTO purchases(purchase_ref,supplier_id) VALUES($1,$2) RETURNING purchase_id id',
        c.ref,
        id(c.id),
      )
      for (const l of lines(c)) {
        await stock(l.id, l.qty)
        await run(
          'INSERT INTO purchase_items(purchase_id,ingredient_id,ordered_qty,line_cost_npr) VALUES($1,$2,$3,$4)',
          po,
          l.id,
          l.qty,
          amount(l.cost, 2, true),
        )
      }
      return po
    }
    case 'receipt':
      return create(
        'INSERT INTO receipts(delivery_ref,purchase_item_id,received_qty) VALUES($1,$2,$3) RETURNING receipt_id id',
        c.ref,
        id(c.id),
        amount(c.qty, 3),
      )
    case 'recipe': {
      amount(c.price, 2)
      let dish
      if (c.id) {
        dish = id(c.id)
        const result = await run(
          'UPDATE menu_items SET price_npr=$1,active=$2 WHERE menu_item_id=$3',
          c.price,
          c.active,
          dish,
        )
        requireValue(result.rowCount, 'Dish not found.')
        await run('DELETE FROM recipes WHERE menu_item_id=$1', dish)
      } else {
        dish = await create(
          'INSERT INTO menu_items(item_name,price_npr) VALUES($1,$2) RETURNING menu_item_id id',
          name(c.name),
          c.price,
        )
      }
      for (const l of lines(c)) {
        await stock(l.id, l.qty)
        await run(
          'INSERT INTO recipes(menu_item_id,ingredient_id,quantity) VALUES($1,$2,$3)',
          dish,
          l.id,
          l.qty,
        )
      }
      return dish
    }
    case 'order': {
      const sale = await create('INSERT INTO orders(order_ref) VALUES($1) RETURNING order_id id', c.ref)
      for (const l of lines(c)) {
        amount(l.qty, 0)
        requireValue(l.qty <= 1000, 'Maximum 1000 portions per dish.')
        const current = await run(
          'SELECT 1 FROM menu_items WHERE menu_item_id=$1 AND active AND price_npr=$2 FOR SHARE',
          l.id,
          amount(l.cost, 2),
        )
        requireValue(current.rowCount, 'Price or availability changed. Reopen this order.')
        await run(
          'INSERT INTO order_items(order_id,menu_item_id,portions) VALUES($1,$2,$3)',
          sale,
          l.id,
          l.qty,
        )
      }
      return sale
    }
    case 'batch': {
      await stock(id(c.id), c.expected)
      await stock(c.id, c.qty)
      const batch = await create(
        'INSERT INTO prep_batches(batch_ref,output_ingredient_id,expected_qty) VALUES($1,$2,$3) RETURNING batch_id id',
        c.ref,
        c.id,
        c.expected,
      )
      for (const l of lines(c)) {
        await stock(l.id, l.qty)
        await run(
          'INSERT INTO batch_inputs(batch_id,ingredient_id,quantity) VALUES($1,$2,$3)',
          batch,
          l.id,
          l.qty,
        )
      }
      await run('UPDATE prep_batches SET actual_qty=$1 WHERE batch_id=$2', c.qty, batch)
      return batch
    }
    case 'waste':
      await stock(id(c.id), c.qty)
      return create(
        'INSERT INTO waste_logs(waste_ref,ingredient_id,quantity,reason,notes) VALUES($1,$2,$3,$4,$5) RETURNING waste_id id',
        c.ref,
        c.id,
        c.qty,
        c.reason,
        c.notes,
      )
    case 'count': {
      await stock(id(c.id), c.qty, true)
      await run('SELECT lock_inventory()')
      const current = await run(
        'SELECT 1 FROM inventory_balances WHERE ingredient_id=$1 AND on_hand=$2',
        c.id,
        amount(c.expected, 3, true),
      )
      requireValue(current.rowCount, 'Stock changed. Reopen the count and verify the physical quantity.')
      return create(
        'INSERT INTO stock_counts(count_ref,ingredient_id,counted_qty,counted_by) VALUES($1,$2,$3,$4) RETURNING count_id id',
        c.ref,
        c.id,
        c.qty,
        name(c.name),
      )
    }
    default:
      requireValue(false, 'Unknown operation.')
  }
}
