export const snapshot = {
  stock: `SELECT b.ingredient_id id, b.ingredient_name name, b.base_unit unit,
       b.on_hand qty, category_name category,i.category_id,i.preferred_supplier,coalesce(i.threshold,r.minimum) minimum,
 coalesce(h.reserved,0) reserved,b.on_hand-coalesce(h.reserved,0) available,
 (select sum(p.line_cost_npr*x.received_qty/p.ordered_qty)/nullif(sum(x.received_qty),0) from purchase_items p join purchase_progress x using(purchase_item_id) where p.ingredient_id=i.ingredient_id) cost,
 (select max(occurred_at) from inventory_movements where ingredient_id=i.ingredient_id) updated,
 (select string_agg(distinct supplier_name, ', ') from purchase_items join purchases using(purchase_id) join suppliers using(supplier_id) where ingredient_id=i.ingredient_id) suppliers
FROM inventory_balances b JOIN ingredients i USING(ingredient_id)
JOIN categories USING(category_id) LEFT JOIN held h USING(ingredient_id) JOIN reorder_levels r USING(ingredient_id)
ORDER BY b.ingredient_name`,
  menu: `SELECT menu_item_id id,item_name name,price_npr price,active,section,description,photo,choices,preferred_supplier FROM menu_items ORDER BY 1`,
  recipes: `SELECT menu_item_id dish,ingredient_id id,quantity qty FROM recipes ORDER BY 1,2`,
  suppliers: `SELECT supplier_id id,supplier_name name,phone FROM suppliers ORDER BY 2`,
  purchases: `SELECT p.purchase_id po,p.supplier_id supplier,p.ordered_at at_time,
    x.purchase_item_id id,x.ingredient_id ingredient,x.ordered_qty qty,
    x.received_qty received,x.outstanding_qty remaining,i.line_cost_npr cost
FROM purchase_progress x JOIN purchases p ON p.purchase_id=x.purchase_id
JOIN purchase_items i ON i.purchase_item_id=x.purchase_item_id ORDER BY po DESC,id`,
  receipts: `SELECT receipt_id id,purchase_item_id line,received_qty qty,received_at at_time
FROM receipts ORDER BY id DESC`,
  orders: `SELECT order_id id,sold_at at_time,total_npr total,
    string_agg(portions || ' × ' || item_name, ', ' ORDER BY order_item_id) items
FROM orders JOIN order_totals USING(order_id) JOIN order_items USING(order_id)
JOIN menu_items USING(menu_item_id) GROUP BY order_id,sold_at,total_npr ORDER BY id DESC`,
  tickets: `SELECT order_id id,service,label,notes,status,started,ready,updated_at FROM kitchen_tickets ORDER BY order_id`,
  lines: `SELECT order_id sale,menu_item_id dish,portions qty,unit_price_npr price
FROM order_items ORDER BY order_item_id DESC`,
  waste: `SELECT waste_id id,ingredient_id ingredient,quantity qty,wasted_at at_time,reason,notes
FROM waste_logs ORDER BY id DESC`,
  counts: `SELECT count_id id,ingredient_id ingredient,counted_qty qty,counted_at at_time,
    counted_by actor,expected_qty expected,variance_qty variance
FROM stock_reconciliation ORDER BY id DESC`,
  batches: `SELECT batch_id id,output_ingredient_id ingredient,actual_qty qty,expected_qty expected,
    completed_at at_time FROM prep_batches ORDER BY id DESC`,
  inputs: `SELECT batch_id batch,ingredient_id id,quantity qty FROM batch_inputs ORDER BY input_id`,
  movements: `SELECT movement_id id,ingredient_id ingredient,quantity_delta qty,occurred_at at_time,
    CASE WHEN receipt_id IS NOT NULL THEN 'Delivery' WHEN order_item_id IS NOT NULL THEN 'Sale'
    WHEN waste_id IS NOT NULL THEN 'Waste' WHEN count_id IS NOT NULL THEN 'Count'
    WHEN input_id IS NOT NULL THEN 'Prep input' ELSE 'Prep output' END kind
FROM inventory_movements ORDER BY id DESC`,
}

// Station views omit vendor details, purchase costs, ledger and management reports.
export function stationQueries(role) {
  if (role === 'manager') return snapshot
  const kitchen = role === 'kitchen'
  const scope = kitchen
    ? "status IN ('New','Confirmed','Preparing','Ready')"
    : "(status NOT IN ('Cancelled','Completed') OR updated_at>=now()-interval '24 hours')"
  const allowed = 'SELECT order_id FROM kitchen_tickets WHERE ' + scope
  return {
    stock: `SELECT b.ingredient_id id,b.ingredient_name name,b.base_unit unit,b.on_hand qty,
 coalesce(h.reserved,0) reserved,b.on_hand-coalesce(h.reserved,0) available,
 coalesce(i.threshold,r.minimum) minimum FROM inventory_balances b JOIN ingredients i USING(ingredient_id)
 LEFT JOIN held h USING(ingredient_id) JOIN reorder_levels r USING(ingredient_id) ORDER BY b.ingredient_name`,
    tickets: 'SELECT * FROM (' + snapshot.tickets + ') t WHERE ' + scope,
    orders: kitchen
      ? 'SELECT order_id id,sold_at at_time FROM orders WHERE order_id IN (' + allowed + ')'
      : 'SELECT * FROM (' + snapshot.orders + ') o WHERE id IN (' + allowed + ')',
    lines:
      'SELECT order_id sale,menu_item_id dish,portions qty' +
      (kitchen ? '' : ',unit_price_npr price') +
      ' FROM order_items WHERE order_id IN (' +
      allowed +
      ')',
    menu: kitchen
      ? 'SELECT menu_item_id id,item_name name FROM menu_items'
      : 'SELECT menu_item_id id,item_name name,price_npr price,active,section,description,photo,choices FROM menu_items ORDER BY 1',
    ...(!kitchen ? { recipes: snapshot.recipes } : {}),
  }
}
