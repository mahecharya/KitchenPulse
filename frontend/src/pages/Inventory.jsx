import React, { useState } from 'react'
import { time, money, low, units } from '../utils/restaurant'
import SupplierPicker from '../forms/SupplierPicker'
import RecordTable from '../components/RecordTable'
import { useRecords } from '../hooks/useRecords'
import { postTransaction } from '../api/restaurant'
export default function Inventory({ restaurant, edit, page, refresh }) {
  const { search, setSearch, tab, tabs, contains } = useRecords(restaurant, edit)
  const [draft, set] = useState(null),
    [error, msg] = useState('')
  const rows = restaurant.stock
    .filter(
      (i) =>
        contains(
          [
            i.name,
            i.category,
            i.suppliers,
            restaurant.suppliers?.find((s) => s.id === i.preferred_supplier)?.name,
          ].join(' '),
        ) && (page === 'alerts' ? low(i) : !tab || (tab === 1 ? i.available > 0 : i.available === 0)),
    )
    .sort((a, b) => low(b) - low(a) || b.available - a.available)
    .map((i) => [
      <b>{i.name}</b>,
      units(i),
      units(i, i.reserved),
      <b className={low(i) ? 'late' : ''}>{units(i, i.available)}</b>,
      i.minimum || 'Off',
      page === 'kitchen' ? null : (
        <div className="flex gap-3">
          <button className="link" onClick={() => edit('count', i)}>
            Count
          </button>
          <button className="link" onClick={() => edit('purchase', { ingredient: i.id })}>
            Buy
          </button>
          <button className="link" onClick={() => set(i)}>
            Edit
          </button>
        </div>
      ),
      i.category,
      i.cost == null ? '—' : money(i.cost),
      <>
        {i.preferred_supplier && (
          <b>{restaurant.suppliers.find((s) => s.id === i.preferred_supplier)?.name} · preferred</b>
        )}
        <small>{i.suppliers || 'No purchases'}</small>
      </>,
      i.updated ? time(i.updated) : '—',
    ])
  async function save(e) {
    e.preventDefault()
    try {
      const { ok, data } = await postTransaction('ingredient', { ...draft, ref: crypto.randomUUID() })
      if (!ok) return msg(data.message)
      set(null)
      msg('')
      refresh()
    } catch {
      msg('Could not verify the change. Refresh and check stock.')
    }
  }
  return (
    <>
      {page === 'inventory' && (
        <div className="row mb-4">
          <button
            className="outline"
            onClick={() =>
              set({ name: '', category: restaurant.stock[0].category_id, unit: 'g', minimum: 0 })
            }
          >
            + Add ingredient
          </button>
          <a href="#reports">Movement history →</a>
        </div>
      )}
      {draft && (
        <form className="panel mb-4" onSubmit={save}>
          <h2>{draft.id ? draft.name : 'New ingredient'}</h2>
          {!draft.id && (
            <>
              <input
                placeholder="Ingredient name"
                required
                value={draft.name}
                onChange={(e) => set({ ...draft, name: e.target.value })}
              />
              <select
                aria-label="Category"
                onChange={(e) => set({ ...draft, category: e.target.value })}
              >
                {[...new Map(restaurant.stock.map((i) => [i.category_id, i.category]))].map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select aria-label="Base unit" onChange={(e) => set({ ...draft, unit: e.target.value })}>
                {['g', 'ml', 'piece'].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </>
          )}
          <SupplierPicker
            suppliers={restaurant.suppliers}
            value={draft}
            patch={(fields) => set({ ...draft, ...fields })}
          />
          <label>
            Minimum ({draft.unit}) · zero disables warning
            <input
              type="number"
              min="0"
              step=".001"
              required
              value={draft.minimum}
              onChange={(e) => set({ ...draft, minimum: e.target.value })}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="row">
            <button type="button" onClick={() => set(null)}>
              Cancel
            </button>
            <button className="primary">Save</button>
          </div>
        </form>
      )}
      <RecordTable
        columns={[
          'Ingredient',
          'On hand',
          'Reserved',
          'Available',
          'Minimum',
          'Actions',
          'Category',
          'NPR / unit',
          'Suppliers',
          'Last movement',
        ].slice(0, page === 'kitchen' ? 5 : 10)}
        rows={page === 'kitchen' ? rows.map((r) => r.slice(0, 5)) : rows}
        {...{ search, setSearch }}
        options={page !== 'alerts' && tabs(['All ingredients', 'Available', 'Depleted'])}
      />
    </>
  )
}
