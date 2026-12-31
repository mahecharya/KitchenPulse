import React from 'react'
import { Plus, X } from 'lucide-react'
import { money, byId } from '../utils/restaurant.js'

const emptyLine = () => ({ id: '', qty: '', cost: '' })
export default function LineItems({ type, restaurant, command, patch, update, select }) {
  const ordering = type === 'order'
  const purchase = type === 'purchase'
  const ingredientById = (id) => byId(restaurant.stock, id)
  return (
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
      {command.lines.map((line, i) => {
        const obj = ordering ? byId(restaurant.menu, line.id) : ingredientById(line.id)
        const scale = line.large ? 1000 : 1
        const step = ordering || obj?.unit === 'piece' ? 1 : 0.001 / scale
        return (
          <div key={i} className="line">
            <label>
              {ordering ? 'Dish' : 'Ingredient'}
              {select(
                ordering ? restaurant.menu.filter((m) => m.active) : restaurant.stock,
                line.id,
                (id) =>
                  update(
                    i,
                    ordering ? { id, cost: byId(restaurant.menu, id)?.price } : { id, large: false },
                  ),
                ordering ? 'dish' : 'item',
              )}
            </label>
            <label>
              {ordering
                ? 'Portions'
                : type === 'recipe' && obj?.unit !== 'piece'
                  ? 'Quantity'
                  : 'Qty ' + (obj?.unit || '')}
              <input
                type="number"
                required
                step={step}
                min={step}
                value={line.qty === '' ? '' : Number((line.qty / scale).toFixed(6))}
                onChange={(e) =>
                  update(i, {
                    qty: e.target.value === '' ? '' : Number((e.target.value * scale).toFixed(3)),
                  })
                }
              />
            </label>
            {type === 'recipe' && ['g', 'ml'].includes(obj?.unit) && (
              <label>
                Unit
                <select value={scale} onChange={(e) => update(i, { large: e.target.value === '1000' })}>
                  <option value="1">{obj.unit}</option>
                  <option value="1000">{obj.unit === 'g' ? 'kg' : 'L'}</option>
                </select>
              </label>
            )}
            {purchase && (
              <label>
                Cost (Rs.)
                <input
                  type="number"
                  required
                  step=".01"
                  min="0"
                  value={line.cost}
                  onChange={(e) => update(i, { cost: e.target.value })}
                />
              </label>
            )}
            {ordering && <span>{money(line.cost * line.qty || 0)}</span>}
            <button
              type="button"
              aria-label="Remove line"
              disabled={command.lines.length === 1}
              onClick={() => patch({ lines: command.lines.filter((_, j) => i !== j) })}
            >
              <X size={17} />
            </button>
          </div>
        )
      })}
      <button
        className="link"
        type="button"
        onClick={() => patch({ lines: [...command.lines, { ...emptyLine(), qty: ordering ? 1 : '' }] })}
      >
        <Plus />
        Add {ordering ? 'dish' : 'ingredient'}
      </button>
    </div>
  )
}
