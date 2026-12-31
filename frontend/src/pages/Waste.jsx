import React from 'react'
import { time, units } from '../utils/restaurant.js'
import RecordTable from '../components/RecordTable.jsx'
import { useRecords } from '../hooks/useRecords.jsx'
export default function Waste({ restaurant, edit }) {
  const { search, setSearch, contains, ingredientById } = useRecords(restaurant, edit)
  const columns = ['Recorded', 'Ingredient', 'Discarded', 'Reason', 'Notes']
  const rows = restaurant.waste
    .map((w) => [
      time(w.at_time),
      ingredientById(w.ingredient).name,
      units(ingredientById(w.ingredient), w.qty),
      w.reason.replace('_', ' '),
      w.notes || '—',
    ])
    .filter((r) => contains(r.join(' ')))

  return <RecordTable {...{ columns, rows, search, setSearch }} />
}
