import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChefHat,
  LayoutDashboard,
  Truck,
  ClipboardList,
  Boxes,
  Pizza,
  ShoppingBag,
  Trash2,
  Scale,
  Bell,
  ChartNoAxesCombined,
  Plus,
  Menu,
  X,
  ArrowUpRight,
  ArrowRight,
  ReceiptText,
  Search,
  Check,
  Store,
  ChevronRight,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import './style.css'

const nav = [
  ['Overview', LayoutDashboard],
  ['Orders', ShoppingBag, 'order'],
  ['Menu & recipes', Pizza, 'recipe'],
  ['Inventory', Boxes, 'count'],
  ['Suppliers', Truck, 'supplier'],
  ['Purchases', ClipboardList, 'purchase'],
  ['Food preparation', ChefHat, 'batch'],
  ['Waste log', Trash2, 'waste'],
  ['Stock counts', Scale, 'count'],
  ['Low stock', Bell, 'purchase'],
  ['Reports', ChartNoAxesCombined],
]
const actions = {
  order: 'New order',
  recipe: 'Add dish',
  supplier: 'Add supplier',
  purchase: 'New purchase',
  receipt: 'Receive delivery',
  batch: 'Record batch',
  count: 'Count stock',
  waste: 'Log waste',
}
const submits = {
  order: 'Place order',
  recipe: 'Save recipe',
  supplier: 'Save supplier',
  purchase: 'Place purchase',
  receipt: 'Receive stock',
  batch: 'Complete batch',
  count: 'Apply count',
  waste: 'Record waste',
}
const tz = 'Asia/Kathmandu'
const fmt = (date, opts) => new Date(date).toLocaleString('en-GB', { timeZone: tz, ...opts })
const day = (date) => fmt(date, { day: 'numeric', month: 'short', year: 'numeric' })
const time = (date) => fmt(date, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const num = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 3 })
const money = (n) => 'Rs. ' + num(n)
const sum = (rows, f) => rows.reduce((a, b) => a + f(b), 0)
const low = (i) => i.minimum > 0 && i.qty <= i.minimum
const tag = (label, color = '') => <span className={'tag ' + color}>{label}</span>
const byId = (list, id) => list.find((v) => v.id === Number(id))
const units = (i, q = i.qty) => num(q) + ' ' + i.unit
const line = () => ({ id: '', qty: '', cost: '' })

function Dish({ id }) {
  const toppings = ['#258145', '#da8b36', '#b35021', '#b43621']
  return (
    <svg className="dish" viewBox="0 0 60 60" aria-hidden="true">
      <circle cx="30" cy="30" r="29" fill="#bd6a2d" />
      <circle cx="30" cy="29" r="28" fill="#ecaa53" />
      <circle cx="30" cy="29" r="24" fill="#bd4523" />
      <circle cx="30" cy="29" r="22.5" fill="#ffd77b" />
      {Array.from({ length: 26 }, (_, k) => {
        let a = k * 2.4 + id,
          r = Math.sqrt(k) * 4
        return (
          <circle
            key={k}
            cx={30 + r * Math.cos(a)}
            cy={29 + r * Math.sin(a)}
            r={(k % 4) + 1}
            fill={['#e98632', '#fff0ac', '#fff8d4'][k % 3]}
          />
        )
      })}
      {Array.from({ length: 10 }, (_, k) => {
        let a = k * 2.4 + id,
          r = Math.sqrt(k) * 6.2
        return (
          <g
            key={k}
            transform={
              'translate(' +
              (30 + r * Math.cos(a)) +
              ' ' +
              (29 + r * Math.sin(a)) +
              ') rotate(' +
              k * 40 +
              ')'
            }
          >
            {id % 4 === 0 ? (
              <circle r="4.8" fill="#b02d1d" />
            ) : id % 4 === 1 ? (
              <ellipse rx="2" ry="4.4" fill={k % 2 ? '#ce3722' : '#368545'} />
            ) : (
              <rect
                width="7"
                height="7"
                x="-4"
                y="-4"
                rx="2"
                fill={k % 3 ? toppings[(id - 1) % 4] : '#50853e'}
              />
            )}
            <circle r="1" fill="#fff4bb" opacity=".6" />
          </g>
        )
      })}
    </svg>
  )
}
function Table({ columns, rows, empty = 'No records yet' }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, k) => (
                <td key={k}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <div className="empty">{empty}</div>}
    </div>
  )
}
function Panel({ title, extra, children, cls = '' }) {
  return (
    <section className={'panel ' + cls}>
      <div className="row panelhead">
        <h2>{title}</h2>
        {extra}
      </div>
      {children}
    </section>
  )
}
function Trend({ orders, period }) {
  const [focus, setFocus] = useState(null)
  const points = Array.from({ length: period }, (_, i) => {
    const date = Date.now() - (period - 1 - i) * 86400000
    return {
      date,
      value: sum(
        orders.filter((o) => day(o.at_time) === day(date)),
        (o) => o.total,
      ),
    }
  })
  const step = Math.ceil(Math.max(...points.map((p) => p.value), 100) / 400) * 100
  const y = (v) => 166 - (v / (4 * step)) * 148,
    x = (i) => 48 + (i * 494) / (period - 1)
  const halfStep = 247 / (period - 1)
  const path = points
    .map(({ value: v }, i) =>
      i
        ? 'C' +
          (x(i) - halfStep) +
          ' ' +
          y(points[i - 1].value) +
          ' ' +
          (x(i) - halfStep) +
          ' ' +
          y(v) +
          ' ' +
          x(i) +
          ' ' +
          y(v)
        : 'M48 ' + y(v),
    )
    .join(' ')
  return (
    <div className="trend">
      <strong>{money(sum(points, (p) => p.value))}</strong>
      <svg
        viewBox="0 0 565 205"
        role="img"
        aria-label="Daily sales in rupees"
        onMouseLeave={() => setFocus(null)}
      >
        <defs>
          <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#34a97b" stopOpacity=".27" />
            <stop offset="1" stopColor="#34a97b" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <text x="0" y={y(k * step) + 4}>
              {k * step >= 1000 ? (k * step) / 1000 + 'k' : k * step}
            </text>
            <path d={'M48 ' + y(k * step) + ' H542'} stroke="#e5eae6" strokeDasharray="4 4" />
          </g>
        ))}
        <path d={path + ' L542 166 H48 Z'} fill="url(#fill)" />
        <path d={path} stroke="#167b58" strokeWidth="3" fill="none" />
        {points.map((p, i) => (
          <g key={i} onMouseEnter={() => setFocus(i)}>
            <circle
              cx={x(i)}
              cy={y(p.value)}
              r={focus === i ? 6 : 4}
              fill="white"
              stroke="#167b58"
              strokeWidth="2.5"
            />
            {i % Math.ceil(period / 7) === 0 && (
              <text textAnchor="middle" x={x(i)} y={193}>
                {fmt(p.date, { day: 'numeric', month: 'short' })}
              </text>
            )}
            <rect
              x={x(i) - 245 / (period - 1)}
              y="0"
              width={490 / (period - 1)}
              height="172"
              fill="transparent"
            />
          </g>
        ))}
      </svg>
      {focus != null && points[focus] && (
        <small>
          {day(points[focus].date)} · {money(points[focus].value)}
        </small>
      )}
    </div>
  )
}
function Overview({ d, go, edit, period, setPeriod }) {
  const today = day(Date.now()),
    orders = d.orders.filter((o) => day(o.at_time) === today)
  const alerts = d.stock.filter(low)
  const week = new Set(Array.from({ length: 7 }, (_, i) => day(Date.now() - i * 86400000)))
  const weekOrders = new Set(d.orders.filter((o) => week.has(day(o.at_time))).map((o) => o.id))
  const popular = d.menu
    .map((m) => ({
      ...m,
      sold: sum(
        d.lines.filter((l) => l.dish === m.id && weekOrders.has(l.sale)),
        (l) => l.qty,
      ),
    }))
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 4)
  const stats = [
    ['Sales today', money(sum(orders, (o) => o.total)), ReceiptText, 1],
    ['Orders today', orders.length, ShoppingBag, 1],
    ['Ingredients', d.stock.length, Boxes, 3],
    ['Low stock', alerts.length, Bell, 9],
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
          <Trend orders={d.orders} period={period} />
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
        <Panel title="Recent orders" extra={link('View all', 1)} cls="flush">
          <Table
            columns={['Order', 'Items', 'Total', 'Time']}
            rows={d.orders.slice(0, 5).map((o) => [
              <button className="link" onClick={() => edit('summary', o)}>
                #{o.id}
              </button>,
              o.items,
              money(o.total),
              time(o.at_time),
            ])}
          />
        </Panel>
        <Panel title="Low stock" extra={link('View all', 9)}>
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

function Records({ page, d, edit }) {
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState(0)
  const ing = (id) => byId(d.stock, id)
  const supplier = (id) => byId(d.suppliers, id).name
  const contains = (s) => String(s).toLowerCase().includes(search.trim().toLowerCase())
  const btn = (title, action, item) => (
    <button className="link" onClick={() => edit(action, item)}>
      {title}
      <ChevronRight size={14} />
    </button>
  )
  const tabs = (names) => (
    <div className="tabs">
      {names.map((n, i) => (
        <button key={n} className={tab === i ? 'chosen' : ''} onClick={() => setTab(i)}>
          {n}
        </button>
      ))}
    </div>
  )
  let columns, rows, options
  if (page === 1) {
    columns = ['Order', 'Sold in Kathmandu', 'Items', 'Total', 'Status', '']
    rows = d.orders
      .filter((o) => contains('#' + o.id + ' ' + o.items))
      .map((o) => [
        '#' + o.id,
        time(o.at_time),
        o.items,
        money(o.total),
        tag('Fulfilled'),
        btn('Details', 'summary', o),
      ])
  } else if (page === 2) {
    return (
      <div className="cards">
        {d.menu.map((m) => (
          <section className="panel" key={m.id}>
            <div className="row">
              <Dish id={m.id} />
              <div className="grow">
                <h2>{m.name}</h2>
                {money(m.price)}
              </div>
              {tag(m.active ? 'Active' : 'Paused', m.active ? '' : 'amber')}
            </div>
            <div className="ingredients">
              {d.recipes
                .filter((l) => l.dish === m.id)
                .map((l) => (
                  <div className="row" key={l.id}>
                    {ing(l.id).name}
                    <b>{units(ing(l.id), l.qty)}</b>
                  </div>
                ))}
            </div>
            <button className="outline full" onClick={() => edit('recipe', m)}>
              Edit recipe
            </button>
          </section>
        ))}
      </div>
    )
  } else if (page === 3 || page === 9) {
    options = page === 3 && tabs(['All ingredients', 'In stock', 'No stock'])
    columns = ['Ingredient', 'Category', 'On hand', 'Reorder level', 'Status', '']
    rows = d.stock
      .filter(
        (i) =>
          contains(i.name + ' ' + i.category) &&
          (page === 9 ? low(i) : !tab || (tab === 1 ? i.qty > 0 : i.qty === 0)),
      )
      .sort((a, b) => low(b) - low(a) || Number(b.qty > 0) - Number(a.qty > 0))
      .map((i) => [
        <b>{i.name}</b>,
        i.category,
        units(i),
        i.minimum ? units(i, i.minimum) : 'Off',
        low(i) ? tag('Low stock', 'amber') : i.qty ? tag('In stock') : tag('Empty', 'gray'),
        page === 9 ? btn('Purchase', 'purchase', { ingredient: i.id }) : btn('Count', 'count', i),
      ])
  } else if (page === 4) {
    columns = ['Supplier', 'Phone', 'Purchases', 'Ordered value', '']
    rows = d.suppliers
      .filter((s) => contains(s.name + ' ' + s.phone))
      .map((s) => {
        const items = d.purchases.filter((p) => p.supplier === s.id)
        return [
          <b>{s.name}</b>,
          s.phone || '—',
          new Set(items.map((p) => p.po)).size,
          money(sum(items, (p) => p.cost)),
          <>
            {btn('Edit', 'supplier', s)} {btn('Purchase', 'purchase', { id: s.id })}
          </>,
        ]
      })
  } else if (page === 5) {
    options = tabs(['Purchase lines', 'Awaiting stock', 'Deliveries'])
    if (tab === 2) {
      columns = ['Received', 'Purchase', 'Supplier', 'Ingredient', 'Quantity']
      rows = d.receipts
        .map((r) => {
          const p = byId(d.purchases, r.line)
          return [
            time(r.at_time),
            '#' + p.po,
            supplier(p.supplier),
            ing(p.ingredient).name,
            units(ing(p.ingredient), r.qty),
          ]
        })
        .filter((r) => contains(r.join(' ')))
    } else {
      columns = ['PO', 'Supplier', 'Ingredient', 'Ordered', 'Received', 'Line cost', '']
      rows = d.purchases
        .filter(
          (p) =>
            (!tab || p.remaining > 0) &&
            contains('#' + p.po + ' ' + supplier(p.supplier) + ' ' + ing(p.ingredient).name),
        )
        .map((p) => [
          '#' + p.po,
          supplier(p.supplier),
          ing(p.ingredient).name,
          units(ing(p.ingredient), p.qty),
          units(ing(p.ingredient), p.received),
          money(p.cost),
          p.remaining ? btn('Receive', 'receipt', p) : tag('Received'),
        ])
    }
  } else if (page === 6) {
    columns = ['Batch', 'Completed', 'Output', 'Inputs', 'Expected', 'Actual']
    rows = d.batches
      .map((b) => [
        '#' + b.id,
        b.at_time ? time(b.at_time) : 'Draft',
        ing(b.ingredient).name,
        d.inputs
          .filter((l) => l.batch === b.id)
          .map((l) => ing(l.id).name + ' ' + units(ing(l.id), l.qty))
          .join(', '),
        units(ing(b.ingredient), b.expected),
        b.qty ? units(ing(b.ingredient), b.qty) : '—',
      ])
      .filter((r) => contains(r.join(' ')))
  } else if (page === 7) {
    columns = ['Recorded', 'Ingredient', 'Discarded', 'Reason', 'Notes']
    rows = d.waste
      .map((w) => [
        time(w.at_time),
        ing(w.ingredient).name,
        units(ing(w.ingredient), w.qty),
        w.reason.replace('_', ' '),
        w.notes || '—',
      ])
      .filter((r) => contains(r.join(' ')))
  } else if (page === 8) {
    columns = ['Counted', 'Ingredient', 'Expected', 'Physical', 'Adjustment', 'Counted by']
    rows = d.counts
      .map((c) => [
        time(c.at_time),
        ing(c.ingredient).name,
        ...[c.expected, c.qty, c.variance].map((q) => units(ing(c.ingredient), q)),
        c.actor,
      ])
      .filter((r) => contains(r.join(' ')))
  } else {
    options = tabs(['Latest 250 movements', 'Sales by dish', 'Waste by ingredient'])
    if (tab === 0) {
      columns = ['Movement', 'Time', 'Ingredient', 'Source', 'Change']
      rows = d.movements.map((m) => [
        '#' + m.id,
        time(m.at_time),
        ing(m.ingredient).name,
        m.kind,
        (m.qty > 0 ? '+' : '') + units(ing(m.ingredient), m.qty),
      ])
    } else if (tab === 1) {
      columns = ['Dish', 'Portions sold', 'All-time sales']
      rows = d.menu.map((m) => {
        const ls = d.lines.filter((l) => l.dish === m.id)
        return [m.name, sum(ls, (l) => l.qty), money(sum(ls, (l) => l.price * l.qty))]
      })
    } else {
      columns = ['Ingredient', 'Incidents', 'All-time waste']
      rows = d.stock
        .map((i) => {
          const ws = d.waste.filter((w) => w.ingredient === i.id)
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
  }
  return (
    <section className="panel flush">
      <div className="row toolbar">
        {options || <h2>{rows.length} records</h2>}
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search records"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search records"
          />
        </label>
      </div>
      <Table
        columns={columns}
        rows={rows}
        empty={search ? 'No matching records' : page === 9 ? 'No low stock alerts' : 'No records yet'}
      />
    </section>
  )
}

function Editor({ type, item = {}, d, close, done }) {
  const ordering = type === 'order',
    purchase = type === 'purchase'
  const ing = (id) => byId(d.stock, id)
  const [c, set] = useState(() => ({
    ref: crypto.randomUUID(),
    id: item.id || '',
    name: type === 'count' ? '' : item.name || '',
    phone: item.phone || '',
    price: item.price || '',
    active: item.active ?? true,
    qty: item.remaining ?? '',
    expected: type === 'count' ? item.qty : '',
    reason: 'spoiled',
    notes: '',
    lines:
      type === 'recipe' && item.id
        ? d.recipes.filter((l) => l.dish === item.id)
        : [{ ...line(), id: purchase ? item.ingredient || '' : '', qty: ordering ? 1 : '' }],
  }))
  const [error, fail] = useState(''),
    [busy, working] = useState(false)
  const ref = useRef()
  useEffect(() => {
    ref.current.showModal()
  }, [])
  const patch = (values) => set({ ...c, ...values })
  const field = (k) => ({ value: c[k] ?? '', onChange: (e) => patch({ [k]: e.target.value }) })
  const update = (i, p) => patch({ lines: c.lines.map((l, j) => (j === i ? { ...l, ...p } : l)) })
  const select = (list, value, onChange, placeholder) => (
    <select
      required
      value={value}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}
    >
      <option value="">Choose {placeholder}</option>
      {list.map((i) => (
        <option key={i.id} value={i.id}>
          {i.name}
        </option>
      ))}
    </select>
  )
  const ingredient = type === 'receipt' ? ing(item.ingredient) : ing(c.id)
  const quantity = (k, label) => (
    <label>
      {label} ({ingredient?.unit || 'base unit'})
      <input
        type="number"
        required
        min={type === 'count' ? 0 : ingredient?.unit === 'piece' ? 1 : 0.001}
        step={ingredient?.unit === 'piece' ? 1 : 0.001}
        max={type === 'receipt' ? item.remaining : undefined}
        {...field(k)}
      />
    </label>
  )
  async function save(e) {
    e.preventDefault()
    if (busy) return
    working(true)
    fail('')
    try {
      const res = await fetch('/api/' + type, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-KitchenPulse': 'console' },
        body: JSON.stringify(c),
      })
      const data = await res.json()
      if (!res.ok) {
        fail(data.message)
        return
      }
      done(type, data.id)
    } catch {
      fail('Connection lost. Check the list before retrying.')
    } finally {
      working(false)
    }
  }
  const summary = type === 'summary'
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <form onSubmit={save}>
        <div className="row">
          <h2>
            {summary
              ? 'Order #' + item.id
              : item.id && ['supplier', 'recipe'].includes(type)
                ? 'Edit ' + (type === 'recipe' ? 'recipe' : 'supplier')
                : actions[type]}
          </h2>
          <button type="button" disabled={busy} onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {summary ? (
          <>
            <small>{time(item.at_time)} · Kathmandu</small>
            <Table
              columns={['Dish', 'Qty', 'Unit price', 'Subtotal']}
              rows={d.lines
                .filter((l) => l.sale === item.id)
                .map((l) => [byId(d.menu, l.dish).name, l.qty, money(l.price), money(l.price * l.qty)])}
            />
            <h2>Total · {money(item.total)}</h2>
          </>
        ) : (
          <>
            {type === 'supplier' && (
              <>
                <label>
                  Supplier name
                  <input {...field('name')} required maxLength={100} />
                </label>
                <label>
                  Phone (optional)
                  <input type="tel" {...field('phone')} />
                </label>
              </>
            )}
            {purchase && (
              <label>Supplier{select(d.suppliers, c.id, (id) => patch({ id }), 'supplier')}</label>
            )}
            {type === 'recipe' && (
              <>
                <label>
                  Dish name
                  <input required maxLength={100} disabled={!!item.id} {...field('name')} />
                </label>
                <label>
                  Price (NPR)
                  <input required type="number" min=".01" step=".01" {...field('price')} />
                </label>
                {item.id && (
                  <label className="inline">
                    <input
                      type="checkbox"
                      checked={c.active}
                      onChange={(e) => patch({ active: e.target.checked })}
                    />
                    Available for sale
                  </label>
                )}
              </>
            )}
            {type === 'receipt' && (
              <p>
                PO #{item.po} · {ingredient.name} · {units(ingredient, item.remaining)} outstanding
              </p>
            )}
            {['batch', 'waste', 'count'].includes(type) && (
              <label>
                {type === 'batch' ? 'Prepared ingredient' : 'Ingredient'}
                {select(
                  d.stock,
                  c.id,
                  (id) => patch({ id, expected: type === 'count' ? ing(id)?.qty : c.expected }),
                  'ingredient',
                )}
                {ingredient && <small>On hand · {units(ingredient)}</small>}
              </label>
            )}
            {type === 'batch' && quantity('expected', 'Expected yield')}
            {['receipt', 'count', 'waste', 'batch'].includes(type) &&
              quantity(
                'qty',
                {
                  receipt: 'Received',
                  count: 'Physical count',
                  waste: 'Discarded',
                  batch: 'Actual yield',
                }[type],
              )}
            {type === 'count' && (
              <>
                <label>
                  Counted by
                  <input required {...field('name')} />
                </label>
                {ingredient && c.qty !== '' && (
                  <p>Inventory adjustment · {units(ingredient, +c.qty - c.expected)}</p>
                )}
              </>
            )}
            {type === 'waste' && (
              <>
                <label>
                  Reason
                  <select {...field('reason')}>
                    {['expired', 'spoiled', 'spillage', 'prep_loss', 'other'].map((r) => (
                      <option key={r} value={r}>
                        {r.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Notes (optional)
                  <input {...field('notes')} />
                </label>
              </>
            )}
            {['recipe', 'order', 'purchase', 'batch'].includes(type) && (
              <div className="lines">
                <b>
                  {ordering
                    ? 'Order items'
                    : type === 'batch'
                      ? 'Ingredients consumed'
                      : purchase
                        ? 'Purchase lines'
                        : 'Ingredients per portion'}
                </b>
                {c.lines.map((l, i) => {
                  const obj = ordering ? byId(d.menu, l.id) : ing(l.id)
                  return (
                    <div key={i} className="line">
                      <label>
                        {ordering ? 'Dish' : 'Ingredient'}
                        {select(
                          ordering ? d.menu.filter((m) => m.active) : d.stock,
                          l.id,
                          (id) => update(i, ordering ? { id, cost: byId(d.menu, id)?.price } : { id }),
                          ordering ? 'dish' : 'item',
                        )}
                      </label>
                      <label>
                        {ordering ? 'Portions' : 'Qty ' + (obj?.unit || '')}
                        <input
                          type="number"
                          required
                          step={ordering || obj?.unit === 'piece' ? 1 : 0.001}
                          min={ordering || obj?.unit === 'piece' ? 1 : 0.001}
                          value={l.qty}
                          onChange={(e) => update(i, { qty: e.target.value })}
                        />
                      </label>
                      {purchase && (
                        <label>
                          Cost (Rs.)
                          <input
                            type="number"
                            required
                            step=".01"
                            min="0"
                            value={l.cost}
                            onChange={(e) => update(i, { cost: e.target.value })}
                          />
                        </label>
                      )}
                      {ordering && <span>{money(l.cost * l.qty || 0)}</span>}
                      <button
                        type="button"
                        aria-label="Remove line"
                        disabled={c.lines.length === 1}
                        onClick={() => patch({ lines: c.lines.filter((_, j) => i !== j) })}
                      >
                        <X size={17} />
                      </button>
                    </div>
                  )
                })}
                <button
                  className="link"
                  type="button"
                  onClick={() => patch({ lines: [...c.lines, { ...line(), qty: ordering ? 1 : '' }] })}
                >
                  <Plus />
                  Add {ordering ? 'dish' : 'ingredient'}
                </button>
              </div>
            )}
            {(ordering || purchase) && (
              <div className="row total">
                <b>Total</b>
                <h2>
                  {money(sum(c.lines, (l) => Number(l.cost || 0) * (ordering ? Number(l.qty) : 1)))}
                </h2>
              </div>
            )}
            {error && <div role="alert">{error}</div>}
            <div className="row actions">
              <button type="button" disabled={busy} className="outline" onClick={close}>
                Cancel
              </button>
              <button disabled={busy} className="primary">
                {busy ? 'Saving…' : submits[type]}
              </button>
            </div>
          </>
        )}
      </form>
    </dialog>
  )
}

const slugs = [
  'overview',
  'orders',
  'menu',
  'inventory',
  'suppliers',
  'purchases',
  'preparation',
  'waste',
  'counts',
  'alerts',
  'reports',
]
const locationPage = () => Math.max(0, slugs.indexOf(location.hash.slice(1)))
function App() {
  const [page, setPage] = useState(locationPage)
  const [d, setData] = useState(null),
    [offline, status] = useState(false)
  const [modal, show] = useState(null),
    [mobile, toggle] = useState(false),
    [notice, notify] = useState('')
  const [period, setPeriod] = useState(7)
  const generation = useRef(0)
  async function refresh() {
    const seq = ++generation.current
    try {
      const res = await fetch('/api/restaurant')
      if (!res.ok) throw Error()
      const data = await res.json()
      if (seq === generation.current) {
        setData(data)
        status(false)
      }
    } catch {
      if (seq === generation.current) status(true)
    }
  }
  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, 5000)
    const route = () => {
      setPage(locationPage())
      toggle(false)
      show(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', route)
    return () => {
      clearInterval(timer)
      window.removeEventListener('hashchange', route)
    }
  }, [])
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(''), 4000)
      return () => clearTimeout(timer)
    }
  }, [notice])
  const go = (i) => {
    location.hash = slugs[i]
    toggle(false)
  }
  const edit = (type, item) => show({ type, item, d })
  const action = nav[page][2] || 'order'
  const alerts = d?.stock.filter(low).length
  const done = (type, id) => {
    show(null)
    refresh()
    go({ order: 1, supplier: 4, recipe: 2, purchase: 5, receipt: 5, batch: 6, waste: 7, count: 8 }[type])
    notify(
      {
        order: 'Order placed',
        supplier: 'Supplier saved',
        recipe: 'Recipe saved',
        purchase: 'Purchase placed',
        receipt: 'Delivery received',
        batch: 'Batch completed',
        count: 'Stock count saved',
        waste: 'Waste recorded',
      }[type] +
        ' · #' +
        id,
    )
  }
  return (
    <>
      {mobile && (
        <button className="scrim" aria-label="Close navigation" onClick={() => toggle(false)} />
      )}
      <aside className={mobile ? 'open' : ''}>
        <div className="brand">
          <span>
            <ChefHat />
          </span>
          KitchenPulse
        </div>
        <nav>
          {nav.map(([title, Icon], i) => (
            <React.Fragment key={title}>
              {[0, 3, 9].includes(i) && (
                <h4>{i === 0 ? 'Restaurant' : i === 3 ? 'Operations' : 'Insights'}</h4>
              )}
              <a
                href={'#' + slugs[i]}
                onClick={() => toggle(false)}
                className={page === i ? 'active' : ''}
              >
                <Icon />
                {title}
                {i === 9 && alerts > 0 && <em>{alerts}</em>}
              </a>
            </React.Fragment>
          ))}
        </nav>
        <div className="location">
          <Store />
          <div>
            Pizza kitchen<small>Kathmandu, Nepal</small>
          </div>
        </div>
      </aside>
      <main>
        <header className="row">
          <div className="inline">
            <button className="hamburger" aria-label="Open navigation" onClick={() => toggle(true)}>
              <Menu />
            </button>
            <span className={'live ' + (offline ? 'off' : '')}>
              <i />
              {offline ? 'Offline' : d ? 'Live' : 'Connecting'}
            </span>
            <span className="date">{day(Date.now())} · Kathmandu</span>
          </div>
          <div className="inline">
            <a href="http://127.0.0.1:3000/d/pulse" target="_blank" rel="noreferrer">
              Grafana <ArrowUpRight size={16} />
            </a>
            <button className="bell" aria-label="Low stock alerts" onClick={() => go(9)}>
              <Bell size={19} />
              {alerts > 0 && <i />}
            </button>
          </div>
        </header>
        <article>
          <div className="row heading">
            <h1>{nav[page][0]}</h1>
            <button className="primary" disabled={!d || offline} onClick={() => edit(action)}>
              <Plus />
              {actions[action]}
            </button>
          </div>
          {offline && (
            <div role="alert">Connection lost. Showing the last available data. Retrying…</div>
          )}
          {d ? (
            page === 0 ? (
              <Overview {...{ d, edit, go, period, setPeriod }} />
            ) : (
              <Records key={page} {...{ d, edit, go, page }} />
            )
          ) : (
            <p>Loading kitchen data…</p>
          )}
        </article>
      </main>
      {modal && <Editor {...modal} close={() => show(null)} done={done} />}
      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
