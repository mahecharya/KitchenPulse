import React, { useEffect, useState, useRef } from 'react'
import { X } from 'lucide-react'
import { time, money, sum, byId, units } from '../utils/restaurant.js'
import { actions, submits } from './actions.js'
import Table from '../components/Table.jsx'
import SupplierPicker from './SupplierPicker'
import LineItems from './LineItems.jsx'
import { postTransaction } from '../api/restaurant.js'
export default function Editor({ type, item = {}, restaurant, close, done }) {
  const ordering = type === 'order',
    purchase = type === 'purchase'
  const ingredientById = (id) => byId(restaurant.stock, id)
  const [command, set] = useState(() => ({
    ref: crypto.randomUUID(),
    preferred_supplier: purchase
      ? item.id || ingredientById(item.ingredient)?.preferred_supplier || ''
      : item.preferred_supplier || '',
    id: item.id || '',
    name: type === 'count' ? '' : item.name || '',
    phone: item.phone || '',
    section: item.section || 'Classic pizzas',
    photo: item.photo || '',
    description: item.description || '',
    choices: item.choices || '',
    price: item.price || '',
    active: item.active ?? true,
    qty: item.remaining ?? '',
    expected: type === 'count' ? item.qty : '',
    reason: 'spoiled',
    notes: '',
    lines:
      type === 'recipe' && item.id
        ? restaurant.recipes.filter((line) => line.dish === item.id)
        : [{ cost: '', id: purchase ? item.ingredient || '' : '', qty: ordering ? 1 : '' }],
  }))
  const [error, fail] = useState(''),
    [busy, working] = useState(false)
  const ref = useRef()
  useEffect(() => {
    ref.current.showModal()
  }, [])
  const patch = (values) => set({ ...command, ...values })
  const field = (k) => ({ value: command[k] ?? '', onChange: (e) => patch({ [k]: e.target.value }) })
  const update = (i, p) =>
    patch({ lines: command.lines.map((line, j) => (j === i ? { ...line, ...p } : line)) })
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
  const ingredient = type === 'receipt' ? ingredientById(item.ingredient) : ingredientById(command.id)
  const quantity = (k, label) => (
    <label>
      {label} ({ingredient?.unit || 'base unit'})
      <input
        type="number"
        required
        min={type === 'count' ? 0 : ingredient?.unit === 'piece' ? 1 : 0.001}
        step={ingredient?.unit === 'piece' ? 1 : 0.001}
        max={type === 'receipt' ? item.remaining : type === 'waste' ? ingredient?.available : undefined}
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
      const { ok, data } = await postTransaction(type, command)
      if (!ok) {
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
              rows={restaurant.lines
                .filter((line) => line.sale === item.id)
                .map((line) => [
                  byId(restaurant.menu, line.dish).name,
                  line.qty,
                  money(line.price),
                  money(line.price * line.qty),
                ])}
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
            {(purchase || type === 'recipe') && (
              <SupplierPicker
                suppliers={restaurant.suppliers}
                value={command}
                patch={patch}
                required={purchase}
              />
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
                <label>
                  Category
                  <input required list="categories" {...field('section')} />
                  <datalist id="categories">
                    {[...new Set(restaurant.menu.map((m) => m.section))].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </datalist>
                </label>
                <label>
                  Description
                  <input {...field('description')} />
                </label>
                <label>
                  Photo URL
                  <input type="url" {...field('photo')} />
                </label>
                <label>
                  Preparation options (comma separated)
                  <input {...field('choices')} />
                </label>
                {item.id && (
                  <label className="inline">
                    <input
                      type="checkbox"
                      checked={command.active}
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
                  restaurant.stock,
                  command.id,
                  (id) =>
                    patch({
                      id,
                      expected: type === 'count' ? ingredientById(id)?.qty : command.expected,
                    }),
                  'ingredient',
                )}
                {ingredient && (
                  <small>
                    On hand · {units(ingredient)}
                    {type === 'waste' && ' · Available ' + units(ingredient, ingredient.available)}
                  </small>
                )}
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
                {ingredient && command.qty !== '' && (
                  <p>Inventory adjustment · {units(ingredient, +command.qty - command.expected)}</p>
                )}
              </>
            )}
            {type === 'waste' && (
              <>
                <label>
                  Reason
                  <select {...field('reason')}>
                    {[
                      'expired',
                      'spoiled',
                      'spillage',
                      'prep_loss',
                      'over_preparation',
                      'mistake',
                      'burnt',
                      'other',
                    ].map((r) => (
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
              <LineItems {...{ type, restaurant, command, patch, update, select }} />
            )}
            {(ordering || purchase) && (
              <div className="row total">
                <b>Total</b>
                <h2>
                  {money(
                    sum(
                      command.lines,
                      (line) => Number(line.cost || 0) * (ordering ? Number(line.qty) : 1),
                    ),
                  )}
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
