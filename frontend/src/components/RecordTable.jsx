import React from 'react'
import { Search } from 'lucide-react'
import Table from '../components/Table.jsx'

export default function RecordTable({
  columns,
  rows,
  options,
  search,
  setSearch,
  empty = 'No records yet',
}) {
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
      <Table columns={columns} rows={rows} empty={search ? 'No matching records' : empty} />
    </section>
  )
}
