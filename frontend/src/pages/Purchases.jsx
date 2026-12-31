import React from 'react'
import { time, money, byId, units } from '../utils/restaurant.js'
import RecordTable from '../components/RecordTable.jsx'
import tag from '../components/tag.jsx'
import { useRecords } from '../hooks/useRecords.jsx'
export default function Purchases({ restaurant, edit }) {
  const { search, setSearch, tab, tabs, contains, ingredientById, supplier, actionButton } = useRecords(
    restaurant,
    edit,
  )
  let columns, rows, options
  options = tabs(['Purchase lines', 'Awaiting stock', 'Deliveries'])
  if (tab === 2) {
    columns = ['Received', 'Purchase', 'Supplier', 'Ingredient', 'Quantity']
    rows = restaurant.receipts
      .map((r) => {
        const p = byId(restaurant.purchases, r.line)
        return [
          time(r.at_time),
          '#' + p.po,
          supplier(p.supplier),
          ingredientById(p.ingredient).name,
          units(ingredientById(p.ingredient), r.qty),
        ]
      })
      .filter((r) => contains(r.join(' ')))
  } else {
    columns = ['PO', 'Supplier', 'Ingredient', 'Ordered', 'Received', 'Line cost', '']
    rows = restaurant.purchases
      .filter(
        (p) =>
          (!tab || p.remaining > 0) &&
          contains('#' + p.po + ' ' + supplier(p.supplier) + ' ' + ingredientById(p.ingredient).name),
      )
      .map((p) => [
        '#' + p.po,
        supplier(p.supplier),
        ingredientById(p.ingredient).name,
        units(ingredientById(p.ingredient), p.qty),
        units(ingredientById(p.ingredient), p.received),
        money(p.cost),
        p.remaining ? actionButton('Receive', 'receipt', p) : tag('Received'),
      ])
  }

  return <RecordTable {...{ columns, rows, search, setSearch, options }} />
}
