import React from 'react'
import { time, money, sum, units } from '../utils/restaurant.js'
import Dish from '../components/Dish.jsx'
import RecordTable from '../components/RecordTable.jsx'
import { useRecords } from '../hooks/useRecords.jsx'
export default function Reports({ restaurant, edit }) {
  const { search, setSearch, tab, tabs, contains, ingredientById } = useRecords(restaurant, edit)
  let columns, rows, options
  options = tabs(['Latest 250 movements', 'Sales by dish', 'Waste by ingredient'])
  if (tab === 0) {
    columns = ['Movement', 'Time', 'Ingredient', 'Source', 'Change']
    rows = restaurant.movements
      .slice(0, 250)
      .map((m) => [
        '#' + m.id,
        time(m.at_time),
        ingredientById(m.ingredient).name,
        m.kind,
        (m.qty > 0 ? '+' : '') + units(ingredientById(m.ingredient), m.qty),
      ])
  } else if (tab === 1) {
    columns = ['Dish', 'Portions sold', 'All-time sales']
    rows = restaurant.menu.map((m) => {
      const ls = restaurant.lines.filter(
        (line) =>
          line.dish === m.id &&
          !restaurant.tickets.some((t) => t.id === line.sale && t.status !== 'Completed'),
      )
      return [m.name, sum(ls, (line) => line.qty), money(sum(ls, (line) => line.price * line.qty))]
    })
  } else {
    columns = ['Ingredient', 'Incidents', 'All-time waste']
    rows = restaurant.stock
      .map((i) => {
        const ws = restaurant.waste.filter((w) => w.ingredient === i.id)
        return [
          i.name,
          ws.length,
          units(
            i,
            sum(ws, (w) => w.qty),
          ),
        ]
      })
      .filter((r) => r[1])
  }
  rows = rows.filter((r) => contains(r.join(' ')))

  return <RecordTable {...{ columns, rows, search, setSearch, options }} />
}
