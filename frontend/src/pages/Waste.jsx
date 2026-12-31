import React from 'react'
import { time, units, money, day, sum } from '../utils/restaurant.js'
import RecordTable from '../components/RecordTable.jsx'
import { useRecords } from '../hooks/useRecords.jsx'
export default function Waste({ restaurant, edit }) {
  const { search, setSearch, contains, ingredientById } = useRecords(restaurant, edit)
  const columns = ['Recorded', 'Ingredient', 'Discarded', 'Reason', 'Estimated loss', 'Notes']
  const rows = restaurant.waste
    .map((w) => [
      time(w.at_time),
      ingredientById(w.ingredient).name,
      units(ingredientById(w.ingredient), w.qty),
      w.reason.replace('_', ' '),
      ingredientById(w.ingredient).cost == null
        ? 'Unknown'
        : money(w.qty * ingredientById(w.ingredient).cost),
      w.notes || '—',
    ])
    .filter((r) => contains(r.join(' ')))

  const dates = Array.from({ length: 14 }, (_, i) => day(Date.now() - i * 86400000))
  const incidents = dates
    .slice(0, 7)
    .map((d) => restaurant.waste.filter((w) => day(w.at_time) === d).length)
  const rising = restaurant.stock.flatMap((i) => {
    const discarded = (week) =>
      sum(
        restaurant.waste.filter((w) => w.ingredient === i.id && week.includes(day(w.at_time))),
        (w) => w.qty,
      )
    const now = discarded(dates.slice(0, 7)),
      previous = discarded(dates.slice(7))
    return now > previous && now > 0
      ? [i.name + ' · ' + units(i, now) + ' (was ' + units(i, previous) + ')']
      : []
  })
  return (
    <div className="space-y-5">
      <section className="panel">
        <h2>Waste incidents · last seven days</h2>
        <div className="flex flex-wrap gap-4 my-4">
          {incidents
            .map((count, i) => (
              <div className="grow" key={i}>
                <small>{dates[i].slice(0, -5)}</small>
                <b>{count}</b>
                <progress aria-label={dates[i]} value={count} max={Math.max(1, ...incidents)} />
              </div>
            ))
            .reverse()}
        </div>
        <b>More discarded than the previous seven days</b>
        <p>{rising.join(' / ') || 'No increases recorded.'}</p>
      </section>
      <RecordTable {...{ columns, rows, search, setSearch }} />
    </div>
  )
}
