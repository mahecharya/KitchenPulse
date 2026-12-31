import React from 'react'
export default function SupplierPicker({ suppliers, value, patch, required = false }) {
  return (
    <>
      <label>
        {required ? 'Supplier' : 'Preferred supplier (optional)'}
        <select
          required={required}
          value={value.preferred_supplier ?? ''}
          onChange={(e) => patch({ preferred_supplier: e.target.value })}
        >
          <option value="">{required ? 'Choose supplier' : 'No preference'}</option>
          <option value="new">+ Custom supplier</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      {value.preferred_supplier === 'new' && (
        <>
          <label>
            Supplier name
            <input
              required
              maxLength={100}
              value={value.supplierName || ''}
              onChange={(e) => patch({ supplierName: e.target.value })}
            />
          </label>
          <label>
            Supplier phone (optional)
            <input
              type="tel"
              maxLength={60}
              value={value.supplierPhone || ''}
              onChange={(e) => patch({ supplierPhone: e.target.value })}
            />
          </label>
        </>
      )}
    </>
  )
}
