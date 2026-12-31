import React from 'react'
import { money, sum } from '../utils/restaurant.js'
import RecordTable from '../components/RecordTable.jsx'
import { useRecords } from '../hooks/useRecords.jsx'
export default function Suppliers({ restaurant, edit }) {
  const { search, setSearch, contains, supplier, actionButton } = useRecords(restaurant, edit)
  const columns = ['Supplier', 'Phone', 'Purchases', 'Ordered value', '']
  const rows = restaurant.suppliers
    .filter((s) => contains(s.name + ' ' + s.phone))
    .map((s) => {
      const items = restaurant.purchases.filter((p) => p.supplier === s.id)
      return [
        <b>{s.name}</b>,
        s.phone || '—',
        new Set(items.map((p) => p.po)).size,
        money(sum(items, (p) => p.cost)),
        <>
          {actionButton('Edit', 'supplier', s)} {actionButton('Purchase', 'purchase', { id: s.id })}
        </>,
      ]
    })

  return <RecordTable {...{ columns, rows, search, setSearch }} />
}
