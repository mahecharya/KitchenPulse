import React, { useState } from 'react'
import { fmt, day, money, sum } from '../utils/restaurant.js'

export default function Trend({ orders, period }) {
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
