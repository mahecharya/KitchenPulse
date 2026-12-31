import React, { useState } from 'react'
import { Plus, Minus, Search } from 'lucide-react'
import { byId, money, time, units, sum } from '../utils/restaurant'
import { postTransaction } from '../api/restaurant'
import Inventory from './Inventory'
const files = [
  '1574071318508-1cdbab80d002',
  '1565299624946-b28f40a0ae38',
  '1604382355076-af4b0eb60143',
  '1534308983496-4fabb1a015ee',
  '1513104890138-7c749659a591',
  '1579751626657-72bc17010498',
  '1548369937-47519962c11a',
  '1527477396000-e27163b481c2',
  '1576107232684-1279f390859f',
  '1556679343-c7306c1976bc',
  '1621263764928-df1444c5e859',
]
export function Photo({ dish }) {
  const index = /Wings/.test(dish.name)
    ? 7
    : /Fries/.test(dish.name)
      ? 8
      : /Tea/.test(dish.name)
        ? 9
        : /Lemonade/.test(dish.name)
          ? 10
          : /Pepperoni|Diavola/.test(dish.name)
            ? 3
            : /Mush/.test(dish.name)
              ? 4
              : /Margherita/.test(dish.name)
                ? 0
                : [5, 1, 2, 6][dish.id % 4]
  return dish.section === 'Dips & extras' && !dish.photo ? (
    <div className="extra">+ {dish.name}</div>
  ) : (
    <img
      alt=""
      loading="lazy"
      src={dish.photo || '/food/' + files[index] + '.jpg'}
      onError={(e) => {
        e.target.style.display = 'none'
      }}
    />
  )
}
function options() {
  return JSON.parse(localStorage.getItem('pulse.settings') || '{"tables":12,"delay":20}')
}
export function Settings() {
  const [prefs, set] = useState(options),
    [saved, save] = useState(false)
  return (
    <form
      className="panel max-w-lg"
      onSubmit={(e) => {
        e.preventDefault()
        localStorage.setItem('pulse.settings', JSON.stringify(prefs))
        save(true)
      }}
    >
      <h2>Station preferences</h2>
      <p>Saved on this browser · Kathmandu time · NPR · prices include all charges</p>
      {['tables', 'delay'].map((k) => (
        <label key={k}>
          {k === 'tables' ? 'Number of tables' : 'Delay warning (minutes)'}
          <input
            required
            type="number"
            min="1"
            max="120"
            value={prefs[k]}
            onChange={(e) => {
              set({ ...prefs, [k]: e.target.value })
              save(false)
            }}
          />
        </label>
      ))}
      <button className="primary">{saved ? 'Preferences saved' : 'Save preferences'}</button>
    </form>
  )
}
export function POS({ restaurant: r, refresh, offline }) {
  const [section, filter] = useState('All'),
    [q, search] = useState(''),
    [cart, set] = useState([]),
    [service, mode] = useState('Dine in'),
    [table, seat] = useState('Table 1'),
    [customer, name] = useState(''),
    [notes, note] = useState(''),
    [message, msg] = useState(''),
    [busy, wait] = useState(false),
    [ref, reset] = useState(() => crypto.randomUUID())
  const dishes = r.menu.filter((m) => m.active),
    sections = ['All', ...new Set(dishes.map((m) => m.section))]
  const parts = (id) => r.recipes.filter((x) => x.dish === id)
  const need = (id) =>
    sum(cart, (line) => line.qty * (parts(line.id).find((x) => x.id === id)?.qty || 0))
  const capacity = (m) =>
    Math.min(
      ...parts(m.id).map((x) => Math.floor((byId(r.stock, x.id).available - need(x.id) + 1e-8) / x.qty)),
    )
  const total = sum(cart, (l) => l.qty * l.price)
  function change(m, n) {
    msg('')
    const current = cart.find((l) => l.id === m.id)
    set(
      current
        ? cart.map((l) => (l.id === m.id ? { ...l, qty: l.qty + n } : l)).filter((l) => l.qty)
        : [...cart, { ...m, qty: 1, option: '' }],
    )
  }
  async function place(e) {
    e.preventDefault()
    wait(true)
    try {
      const result = await postTransaction('order', {
        ref,
        service,
        label: service === 'Dine in' ? table : customer || 'Walk-in',
        notes: [
          service === 'Dine in' ? customer : '',
          notes,
          ...cart.filter((l) => l.option).map((l) => l.name + ' · ' + l.option),
        ]
          .filter(Boolean)
          .join(' / '),
        lines: cart.map((l) => ({ id: l.id, qty: l.qty, cost: l.price })),
      })
      if (!result.ok) return msg(result.data.message)
      msg('Order #' + result.data.id + ' sent to kitchen')
      reset(crypto.randomUUID())
      set([])
      note('')
      name('')
      refresh()
    } catch {
      msg('Connection lost. Check live orders before retrying.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="pos">
      <div className="categories">
        {sections.map((s) => (
          <button key={s} className={section === s ? 'chosen' : ''} onClick={() => filter(s)}>
            {s}
          </button>
        ))}
      </div>
      <div>
        <label className="search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search dishes or ingredients"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <div className="foodgrid">
          {dishes
            .filter(
              (m) =>
                (section === 'All' || m.section === section) &&
                [m.name, m.description, ...parts(m.id).map((x) => byId(r.stock, x.id).name)]
                  .join(' ')
                  .toLowerCase()
                  .includes(q.toLowerCase()),
            )
            .map((m) => {
              const left = capacity(m)
              return (
                <button
                  className="food"
                  key={m.id}
                  disabled={left < 1 || busy}
                  onClick={() => change(m, 1)}
                >
                  <Photo dish={m} />
                  <b>{m.name}</b>
                  <small>
                    {m.description ||
                      parts(m.id)
                        .slice(-3)
                        .map((x) => byId(r.stock, x.id).name)
                        .join(', ')}
                  </small>
                  <span className="row">
                    {money(m.price)}
                    <small>{left < 1 ? 'Sold out' : left + ' left'}</small>
                  </span>
                </button>
              )
            })}
        </div>
        <p className="no-match">No dishes match this search.</p>
        <small className="mt-3">
          Illustrative photos · capacity assumes no other dishes use the same stock.
        </small>
      </div>
      {!!cart.length && (
        <button
          className="jump primary"
          onClick={() => document.querySelector('.cart').scrollIntoView()}
        >
          View order · {money(total)}
        </button>
      )}
      <form className="panel cart" onSubmit={place}>
        <h2>Current order</h2>
        <div className="tabs">
          {['Dine in', 'Takeaway'].map((s) => (
            <button
              key={s}
              type="button"
              className={s === service ? 'chosen' : ''}
              onClick={() => mode(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {service === 'Dine in' && (
            <select aria-label="Table" value={table} onChange={(e) => seat(e.target.value)}>
              {Array.from({ length: +options().tables }, (_, i) => (
                <option key={i}>Table {i + 1}</option>
              ))}
            </select>
          )}
          <input
            className="grow"
            maxLength="60"
            placeholder="Guest name"
            value={customer}
            onChange={(e) => name(e.target.value)}
          />
        </div>
        {!cart.length && <small>Tap a dish to begin.</small>}
        {cart.map((l) => (
          <div key={l.id} className="cartline">
            <div className="row">
              <b>{l.name}</b>
              {money(l.qty * l.price)}
            </div>
            <div className="row">
              <button
                type="button"
                disabled={busy}
                aria-label="Decrease quantity"
                onClick={() => change(l, -1)}
              >
                <Minus size={16} />
              </button>
              {l.qty}
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={capacity(l) < 1 || busy}
                onClick={() => change(l, 1)}
              >
                <Plus size={16} />
              </button>
              <button disabled={busy} type="button" onClick={() => change(l, -l.qty)}>
                Remove
              </button>
            </div>
            <select
              aria-label="Preparation"
              value={l.option}
              onChange={(e) =>
                set(cart.map((x) => (x.id === l.id ? { ...x, option: e.target.value } : x)))
              }
            >
              <option value="">Standard prep</option>
              {(
                l.choices ||
                (/pizzas/.test(l.section) ? 'Well done,Light bake,Extra slices' : 'Pack separately')
              )
                .split(',')
                .map((v) => (
                  <option key={v}>{v.trim()}</option>
                ))}
            </select>
          </div>
        ))}
        <button
          type="button"
          className="link"
          onClick={() => {
            filter('Dips & extras')
            search('')
            document.querySelector('.categories').scrollIntoView()
          }}
        >
          + Add dips & extras
        </button>
        <input
          placeholder="Kitchen instructions"
          maxLength="200"
          value={notes}
          onChange={(e) => note(e.target.value)}
        />
        <div className="row">
          Subtotal <b>{money(total)}</b>
        </div>
        <small>Tax included · no service charge</small>
        {message && (
          <p role="status">
            {message} <a href="#orders">View orders</a>
          </p>
        )}
        <button className="primary" disabled={!cart.length || busy || offline}>
          Place order · {money(total)}
        </button>
      </form>
    </div>
  )
}
export function Board({ restaurant: r, page, refresh, edit, role }) {
  const kitchen = page === 'kitchen'
  const [filter, set] = useState('Active'),
    [error, msg] = useState(''),
    [busy, wait] = useState(false)
  const [query, search] = useState('')
  const next = {
    New: 'Confirmed',
    Confirmed: 'Preparing',
    Preparing: 'Ready',
    Ready: 'Served',
    Served: 'Completed',
  }
  const stages = kitchen
    ? ['Active', 'New', 'Confirmed', 'Preparing', 'Ready', 'Stock']
    : ['Active', ...Object.keys(next), 'Completed', 'Cancelled']
  async function move(t, target) {
    if (target === 'Cancelled' && !confirm('Cancel this order and release reserved stock?')) return
    wait(true)
    msg('')
    try {
      const result = await postTransaction('ticket', {
        ref: crypto.randomUUID(),
        id: t.id,
        status: t.status,
        next: target,
      })
      if (!result.ok) msg(result.data.message)
      await refresh()
    } catch {
      msg('Check the connection and refresh.')
    } finally {
      wait(false)
    }
  }
  const list = r.tickets
    .filter((t) =>
      filter === 'Active'
        ? kitchen
          ? ['New', 'Confirmed', 'Preparing', 'Ready'].includes(t.status)
          : next[t.status]
        : t.status === filter,
    )
    .filter((t) =>
      ('#' + t.id + ' ' + t.label + ' ' + byId(r.orders, t.id).items)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => (filter === 'Active' ? a.id - b.id : b.id - a.id))
  return (
    <>
      {!kitchen && (
        <input
          className="mb-4 w-full"
          type="search"
          aria-label="Search orders"
          placeholder="Order number, table, guest or dish"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      )}
      <div className="tabs mb-5">
        {stages.map((s) => (
          <button key={s} className={filter === s ? 'chosen' : ''} onClick={() => set(s)}>
            {s}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {filter === 'Stock' ? (
        <Inventory restaurant={r} edit={edit} page="kitchen" />
      ) : (
        <div className={'cards ' + (kitchen ? 'kds' : '')}>
          {!list.length && <p>No tickets in this view.</p>}
          {list.map((t) => {
            const o = byId(r.orders, t.id),
              elapsed = Math.max(
                0,
                Math.floor(
                  (new Date(t.ready || (t.status === 'Cancelled' ? t.updated_at : Date.now())) -
                    new Date(t.started || o.at_time)) /
                    60000,
                ),
              )
            const target =
              (role === 'kitchen' && t.status === 'Ready') ||
              (role === 'pos' && ['Confirmed', 'Preparing'].includes(t.status))
                ? null
                : kitchen && t.status === 'New'
                  ? 'Preparing'
                  : next[t.status]
            return (
              <section key={t.id} className="panel ticket">
                <div className="row">
                  <h2>
                    #{t.id} · {t.label}
                  </h2>
                  <span className="tag">{t.status}</span>
                </div>
                <small>
                  {time(o.at_time)} · {t.service}
                </small>
                <b className={elapsed >= options().delay ? 'late' : ''}>
                  {elapsed} min {t.started ? 'prep' : 'waiting'}
                </b>
                {r.lines
                  .filter((l) => l.sale === o.id)
                  .map((l) => (
                    <div className="portion" key={l.dish}>
                      {l.qty} × {byId(r.menu, l.dish).name}
                    </div>
                  ))}
                {t.notes && <p>{t.notes}</p>}
                {!kitchen && (
                  <button className="link" onClick={() => edit('summary', o)}>
                    {money(o.total)} · Details
                  </button>
                )}
                <div className="row mt-4">
                  {role !== 'kitchen' && ['New', 'Confirmed'].includes(t.status) && (
                    <button disabled={busy} onClick={() => move(t, 'Cancelled')}>
                      Cancel
                    </button>
                  )}
                  {target && (
                    <button className="primary grow" disabled={busy} onClick={() => move(t, target)}>
                      {
                        {
                          Confirmed: 'Confirm',
                          Preparing: 'Start prep',
                          Ready: 'Mark ready',
                          Served: 'Mark served',
                          Completed: 'Complete',
                        }[target]
                      }
                    </button>
                  )}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}
