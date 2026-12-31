import React from 'react'
import { money, byId, units } from '../utils/restaurant.js'
import { Photo } from './Service.jsx'
import tag from '../components/tag.jsx'

export default function MenuRecipes({ restaurant, edit, page }) {
  const ingredientById = (id) => byId(restaurant.stock, id)
  const [query, search] = React.useState(''),
    [sort, order] = React.useState('name')
  const dishes = restaurant.menu
    .filter((m) => (m.name + ' ' + m.section).toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => (sort === 'price' ? a.price - b.price : a.name.localeCompare(b.name)))
  return (
    <>
      <div className="flex gap-3 mb-4">
        <input
          className="min-w-0 grow"
          type="search"
          placeholder="Dish or category"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Sort menu" value={sort} onChange={(e) => order(e.target.value)}>
          <option value="name">Name</option>
          <option value="price">Price ↑</option>
        </select>
      </div>
      {!dishes.length && <p>No matching dishes.</p>}
      <p className="mb-4">
        KitchenPulse demo · portion weights and costs are estimates.{' '}
        <a href="https://www.sicily.com.np/menus" target="_blank" rel="noreferrer">
          Menu reference ↗
        </a>
      </p>
      <div className="cards">
        {dishes.map((m) => (
          <section className="panel" key={m.id}>
            <div className="row">
              {page === 'menu' && <Photo dish={m} />}
              <div className="grow">
                <h2>{m.name}</h2>
                {money(m.price)}
              </div>
              {tag(m.active ? 'Active' : 'Paused', m.active ? '' : 'amber')}
            </div>
            <small>
              {m.section} · {m.description}
            </small>
            {m.preferred_supplier && (
              <small>
                Preferred supplier · {byId(restaurant.suppliers, m.preferred_supplier)?.name}
              </small>
            )}
            {page === 'recipes' && (
              <div className="ingredients">
                {restaurant.recipes
                  .filter((line) => line.dish === m.id)
                  .map((line) => (
                    <div className="row" key={line.id}>
                      {ingredientById(line.id).name}
                      <b>{units(ingredientById(line.id), line.qty)}</b>
                      <span>
                        {ingredientById(line.id).cost == null
                          ? '—'
                          : money(line.qty * ingredientById(line.id).cost)}
                      </span>
                    </div>
                  ))}
              </div>
            )}
            <b>
              Estimated cost ·{' '}
              {restaurant.recipes
                .filter((l) => l.dish === m.id)
                .some((l) => ingredientById(l.id).cost == null)
                ? 'Missing price'
                : money(
                    restaurant.recipes
                      .filter((l) => l.dish === m.id)
                      .reduce((v, l) => v + l.qty * ingredientById(l.id).cost, 0),
                  )}
            </b>
            <button className="outline full" onClick={() => edit('recipe', m)}>
              {page === 'menu' ? 'Edit dish' : 'Edit recipe'}
            </button>
          </section>
        ))}
      </div>
    </>
  )
}
