import React from 'react'

export default function Panel({ title, extra, children, cls = '' }) {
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
