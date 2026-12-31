import React from 'react'
import { time, units } from '../utils/restaurant.js'
import RecordTable from '../components/RecordTable.jsx'
import { useRecords } from '../hooks/useRecords.jsx'
export default function Preparation({ restaurant, edit }) {
  const { search, setSearch, contains, ingredientById } = useRecords(restaurant, edit)
  const columns = ['Batch', 'Completed', 'Output', 'Inputs', 'Expected', 'Actual']
  const rows = restaurant.batches
    .map((b) => [
      '#' + b.id,
      b.at_time ? time(b.at_time) : 'Draft',
      ingredientById(b.ingredient).name,
      restaurant.inputs
        .filter((line) => line.batch === b.id)
        .map((line) => ingredientById(line.id).name + ' ' + units(ingredientById(line.id), line.qty))
        .join(', '),
      units(ingredientById(b.ingredient), b.expected),
      b.qty ? units(ingredientById(b.ingredient), b.qty) : '—',
    ])
    .filter((r) => contains(r.join(' ')))

  return <RecordTable {...{ columns, rows, search, setSearch }} />
}
