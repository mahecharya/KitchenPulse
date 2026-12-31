import React from 'react'
import { time, money } from '../utils/restaurant.js'
import RecordTable from '../components/RecordTable.jsx'
import tag from '../components/tag.jsx'
import { useRecords } from '../hooks/useRecords.jsx'
export default function Orders({ restaurant, edit }) {
  const { search, setSearch, contains, actionButton } = useRecords(restaurant, edit)
  const columns = ['Order', 'Sold in Kathmandu', 'Items', 'Total', 'Status', '']
  const rows = restaurant.orders
    .filter((o) => contains('#' + o.id + ' ' + o.items))
    .map((o) => [
      '#' + o.id,
      time(o.at_time),
      o.items,
      money(o.total),
      tag('Fulfilled'),
      actionButton('Details', 'summary', o),
    ])

  return <RecordTable {...{ columns, rows, search, setSearch }} />
}
