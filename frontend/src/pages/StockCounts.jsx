import React from 'react'
import { time, units } from '../utils/restaurant.js'
import RecordTable from '../components/RecordTable.jsx'
import { useRecords } from '../hooks/useRecords.jsx'
export default function StockCounts({ restaurant, edit }) {
  const { search, setSearch, contains, ingredientById } = useRecords(restaurant, edit)
  const columns = ['Counted', 'Ingredient', 'Expected', 'Physical', 'Adjustment', 'Counted by']
  const rows = restaurant.counts
    .map((c) => [
      time(c.at_time),
      ingredientById(c.ingredient).name,
      ...[c.expected, c.qty, c.variance].map((q) => units(ingredientById(c.ingredient), q)),
      c.actor,
    ])
    .filter((r) => contains(r.join(' ')))

  return <RecordTable {...{ columns, rows, search, setSearch }} />
}
