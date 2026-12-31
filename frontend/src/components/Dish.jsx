import React from 'react'

export default function Dish({ id }) {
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
