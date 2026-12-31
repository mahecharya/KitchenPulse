import React from 'react'
import { Boxes, ShoppingBag, Bell, Plus, ArrowRight, ReceiptText } from 'lucide-react'
import { day, time, money, sum, low, units } from '../utils/restaurant.js'
import Panel from '../components/Panel.jsx'
import Dish from '../components/Dish.jsx'
import Trend from '../components/Trend.jsx'
import Table from '../components/Table.jsx'
import tag from '../components/tag.jsx'

export default function Overview({ restaurant, go, edit, period, setPeriod }) {
  const today = day(Date.now()),
    orders = restaurant.orders.filter((o) => day(o.at_time) === today)
  const alerts = restaurant.stock.filter(low)
  const week = new Set(Array.from({ length: 7 }, (_, i) => day(Date.now() - i * 86400000)))
  const weekOrders = new Set(restaurant.orders.filter((o) => week.has(day(o.at_time))).map((o) => o.id))
  const popular = restaurant.menu
    .map((m) => ({
      ...m,
      sold: sum(
        restaurant.lines.filter((line) => line.dish === m.id && weekOrders.has(line.sale)),
        (line) => line.qty,
      ),
    }))
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 4)
  const stats = [
    ['Sales today', money(sum(orders, (o) => o.total)), ReceiptText, 'orders'],
    ['Orders today', orders.length, ShoppingBag, 'orders'],
    ['Ingredients', restaurant.stock.length, Boxes, 'inventory'],
    ['Low stock', alerts.length, Bell, 'alerts'],
  ]
  const link = (label, index) => (
    <button className="link" onClick={() => go(index)}>
      {label} <ArrowRight size={15} />
    </button>
  )
  return (
    <>
      <div className="stats">
        {stats.map(([name, value, Icon, page], i) => (
          <button key={name} onClick={() => go(page)}>
            <span className={'tile t' + i}>
              <Icon size={22} />
            </span>
            <span>
              {name}
              <b>{value}</b>
            </span>
          </button>
        ))}
      </div>
      <div className="grid">
        <Panel
          title="Sales overview"
          extra={
            <select
              aria-label="Sales period"
              value={period}
              onChange={(e) => setPeriod(+e.target.value)}
            >
              {[7, 14, 30].map((p) => (
                <option value={p} key={p}>
                  Last {p} days
                </option>
              ))}
            </select>
          }
        >
          <Trend orders={restaurant.orders} period={period} />
        </Panel>
        <Panel title="Popular dishes" extra={<small>Past 7 days</small>}>
          {popular.map((m) => (
            <button className="rank" key={m.id} onClick={() => edit('recipe', m)}>
              <Dish id={m.id} />
              <span>
                <b>{m.name}</b>
                <small>{money(m.price)}</small>
              </span>
              <b>{m.sold} sold</b>
            </button>
          ))}
        </Panel>
        <Panel title="Recent orders" extra={link('View all', 'orders')} cls="flush">
          <Table
            columns={['Order', 'Items', 'Total', 'Time']}
            rows={restaurant.orders.slice(0, 5).map((o) => [
              <button className="link" onClick={() => edit('summary', o)}>
                #{o.id}
              </button>,
              o.items,
              money(o.total),
              time(o.at_time),
            ])}
          />
        </Panel>
        <Panel title="Low stock" extra={link('View all', 'alerts')}>
          {alerts.slice(0, 4).map((i) => (
            <div className="alert" key={i.id}>
              <div className="row">
                <b>{i.name}</b>
                {tag(units(i) + ' left', 'amber')}
              </div>
              <progress max={i.minimum} value={i.qty} />
              <small>Reorder level · {units(i, i.minimum)}</small>
            </div>
          ))}
          {!alerts.length && (
            <p className="empty">All monitored items are above their reorder levels.</p>
          )}
          <button
            className="outline full"
            onClick={() => edit('purchase', { ingredient: alerts[0]?.id })}
          >
            <Plus />
            New purchase
          </button>
        </Panel>
      </div>
    </>
  )
}
