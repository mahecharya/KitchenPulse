import React from 'react'
import { low, units } from '../utils/restaurant.js'
import RecordTable from '../components/RecordTable.jsx'
import tag from '../components/tag.jsx'
import { useRecords } from '../hooks/useRecords.jsx'
export default function Inventory({ restaurant, edit, page }) {
  const { search, setSearch, tab, tabs, contains, actionButton } = useRecords(restaurant, edit)
  const options = page === 'inventory' && tabs(['All ingredients', 'In stock', 'No stock'])
  const columns = ['Ingredient', 'Category', 'On hand', 'Reorder level', 'Status', '']
  const rows = restaurant.stock
    .filter(
      (i) =>
        contains(i.name + ' ' + i.category) &&
        (page === 'alerts' ? low(i) : !tab || (tab === 1 ? i.qty > 0 : i.qty === 0)),
    )
    .sort((a, b) => low(b) - low(a) || Number(b.qty > 0) - Number(a.qty > 0))
    .map((i) => [
      <b>{i.name}</b>,
      i.category,
      units(i),
      i.minimum ? units(i, i.minimum) : 'Off',
      low(i) ? tag('Low stock', 'amber') : i.qty ? tag('In stock') : tag('Empty', 'gray'),
      page === 'alerts'
        ? actionButton('Purchase', 'purchase', { ingredient: i.id })
        : actionButton('Count', 'count', i),
    ])

  return (
    <RecordTable
      {...{ columns, rows, search, setSearch, options }}
      empty={page === 'alerts' ? 'No low stock alerts' : undefined}
    />
  )
}
