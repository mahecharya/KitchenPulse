import React from 'react'
import { money, byId, units } from '../utils/restaurant.js'
import Dish from '../components/Dish.jsx'
import tag from '../components/tag.jsx'

export default function MenuRecipes({ restaurant, edit }) {
  const ingredientById = (id) => byId(restaurant.stock, id)
  return (
    <div className="cards">
      {restaurant.menu.map((m) => (
        <section className="panel" key={m.id}>
          <div className="row">
            <Dish id={m.id} />
            <div className="grow">
              <h2>{m.name}</h2>
              {money(m.price)}
            </div>
            {tag(m.active ? 'Active' : 'Paused', m.active ? '' : 'amber')}
          </div>
          <div className="ingredients">
            {restaurant.recipes
              .filter((line) => line.dish === m.id)
              .map((line) => (
                <div className="row" key={line.id}>
                  {ingredientById(line.id).name}
                  <b>{units(ingredientById(line.id), line.qty)}</b>
                </div>
              ))}
          </div>
          <button className="outline full" onClick={() => edit('recipe', m)}>
            Edit recipe
          </button>
        </section>
      ))}
    </div>
  )
}
