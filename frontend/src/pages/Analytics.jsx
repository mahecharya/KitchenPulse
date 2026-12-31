import React, { useState } from 'react'
import { money, sum, num, day } from '../utils/restaurant'
import Table from '../components/Table'
import Trend from '../components/Trend'
export default function Analytics({ restaurant: r }) {
  const [days, set] = useState(7)
  const dates = Array.from({ length: days }, (_, i) => day(Date.now() - i * 86400000)).reverse()
  const included = (o) => dates.includes(day(o.at_time))
  const orders = r.orders.filter(
    (o) => included(o) && !r.tickets.some((t) => t.id === o.id && t.status !== 'Completed'),
  )
  const movements = r.movements.filter(included)
  const metrics = r.stock.map((i) => {
    const rows = movements.filter((m) => m.ingredient === i.id)
    const used = -sum(
      rows.filter((m) => m.kind === 'Sale'),
      (m) => m.qty,
    )
    const waste = -sum(
      rows.filter((m) => m.kind === 'Waste'),
      (m) => m.qty,
    )
    let level = i.qty,
      hits = 0
    for (const m of rows) {
      if (i.minimum && level <= i.minimum && level - m.qty > i.minimum) hits++
      level -= m.qty
    }
    const avg = (level + i.qty) / 2
    return [
      i.name,
      i.unit,
      num(used),
      num(waste),
      i.cost == null ? '—' : money(i.cost * used),
      i.cost == null ? '—' : money(i.cost * waste),
      avg ? num(used / avg) + '×' : '—',
      hits,
    ]
  })
  return (
    <div className="space-y-5">
      <div className="row">
        <b>
          {orders.length} completed orders · {money(sum(orders, (o) => o.total))}
        </b>
        <select aria-label="Reporting period" value={days} onChange={(e) => set(+e.target.value)}>
          {[1, 7, 14, 28].map((d) => (
            <option key={d} value={d}>
              {d === 1 ? 'Today' : 'Last ' + d + ' days'}
            </option>
          ))}
        </select>
      </div>
      <div className="grid">
        <section className="panel">
          <h2>Revenue · NPR</h2>
          {days === 1 ? (
            <h3>{money(sum(orders, (o) => o.total))}</h3>
          ) : (
            <Trend orders={orders} period={days} />
          )}
        </section>
        <section className="panel">
          <h2>Demand by dish</h2>
          {r.menu
            .map((m) => [
              m.name,
              sum(
                r.lines.filter((l) => l.dish === m.id && orders.some((o) => o.id === l.sale)),
                (l) => l.qty,
              ),
            ])
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([n, v]) => (
              <div className="row py-2" key={n}>
                {n}
                <b>{v} sold</b>
              </div>
            ))}
        </section>
      </div>
      <section className="panel">
        {days >= 7 && (
          <>
            <h2>Seven-day totals</h2>
            <Table
              columns={['Period ending', 'Orders', 'Revenue', 'Waste incidents']}
              rows={Array.from({ length: days / 7 }, (_, i) => {
                const period = dates.slice(i * 7, i * 7 + 7)
                const match = (o) => period.includes(day(o.at_time))
                const sales = orders.filter(match)
                return [
                  period[6],
                  sales.length,
                  money(sum(sales, (o) => o.total)),
                  r.waste.filter(match).length,
                ]
              }).reverse()}
            />
          </>
        )}
        <h2 className="mt-5">Daily activity</h2>
        <Table
          columns={['Business date', 'Orders', 'Revenue', 'Waste incidents', 'Estimated loss']}
          rows={dates
            .slice()
            .reverse()
            .map((date) => {
              const o = orders.filter((x) => day(x.at_time) === date),
                w = r.waste.filter((x) => day(x.at_time) === date)
              return [
                date,
                o.length,
                money(sum(o, (x) => x.total)),
                w.length,
                w.some((x) => r.stock.find((i) => i.id === x.ingredient).cost == null)
                  ? 'Unknown'
                  : money(sum(w, (x) => r.stock.find((i) => i.id === x.ingredient).cost * x.qty)),
              ]
            })}
        />
      </section>
      <section className="panel">
        <h2>Consumption & loss</h2>
        <p className="my-3">
          Sorted by estimated waste cost. Turnover uses recipe consumption divided by average opening and
          closing stock. Low events count on-hand crossings at current thresholds.
        </p>
        <Table
          columns={[
            'Ingredient',
            'Unit',
            'Used',
            'Wasted',
            'Food cost',
            'Waste cost',
            'Turnover',
            'Low events',
          ]}
          rows={metrics.sort(
            (a, b) =>
              parseFloat(b[5].replace(/[^0-9.]/g, '') || 0) -
              parseFloat(a[5].replace(/[^0-9.]/g, '') || 0),
          )}
        />
      </section>
    </div>
  )
}
