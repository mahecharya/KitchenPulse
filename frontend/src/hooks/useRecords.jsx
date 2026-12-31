import React, { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { byId } from '../utils/restaurant.js'

export function useRecords(restaurant, edit) {
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState(0)
  const ingredientById = (id) => byId(restaurant.stock, id)
  const supplier = (id) => byId(restaurant.suppliers, id).name
  const contains = (s) => String(s).toLowerCase().includes(search.trim().toLowerCase())
  const actionButton = (title, action, item) => (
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
  return { search, setSearch, tab, tabs, contains, ingredientById, supplier, actionButton }
}
