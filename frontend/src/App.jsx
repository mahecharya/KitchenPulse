import React, { useEffect, useState } from 'react'
import { ChefHat, Bell, Plus, Menu, ArrowUpRight, Check, Store } from 'lucide-react'
import { day, low } from './utils/restaurant.js'
import { actions } from './forms/actions.js'
import Editor from './forms/Editor.jsx'
import { navigation } from './navigation.js'
import { useRestaurant } from './hooks/useRestaurant.js'
const locationPage = () =>
  Object.hasOwn(navigation, location.hash.slice(1)) ? location.hash.slice(1) : 'overview'
export default function App() {
  const [page, setPage] = useState(locationPage)
  const { restaurant, offline, refresh } = useRestaurant()
  const [modal, show] = useState(null),
    [mobile, toggle] = useState(false),
    [notice, notify] = useState('')
  const [period, setPeriod] = useState(7)
  useEffect(() => {
    const route = () => {
      setPage(locationPage())
      toggle(false)
      show(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', route)
    return () => {
      window.removeEventListener('hashchange', route)
    }
  }, [])
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(''), 4000)
      return () => clearTimeout(timer)
    }
  }, [notice])
  const go = (slug) => {
    location.hash = slug
    toggle(false)
  }
  const edit = (type, item) => show({ type, item, restaurant })
  const { title, action, component: Page } = navigation[page]
  const alerts = restaurant?.stock.filter(low).length
  const done = (type, id) => {
    show(null)
    refresh()
    go(
      {
        order: 'orders',
        supplier: 'suppliers',
        recipe: 'menu',
        purchase: 'purchases',
        receipt: 'purchases',
        batch: 'preparation',
        waste: 'waste',
        count: 'counts',
      }[type],
    )
    notify(
      {
        order: 'Order placed',
        supplier: 'Supplier saved',
        recipe: 'Recipe saved',
        purchase: 'Purchase placed',
        receipt: 'Delivery received',
        batch: 'Batch completed',
        count: 'Stock count saved',
        waste: 'Waste recorded',
      }[type] +
        ' · #' +
        id,
    )
  }
  return (
    <>
      {mobile && (
        <button className="scrim" aria-label="Close navigation" onClick={() => toggle(false)} />
      )}
      <aside className={mobile ? 'open' : ''}>
        <div className="brand">
          <span>
            <ChefHat />
          </span>
          KitchenPulse
        </div>
        <nav>
          {Object.entries(navigation).map(([slug, { title, icon: Icon }]) => (
            <React.Fragment key={title}>
              {['overview', 'menu', 'history'].includes(slug) && (
                <h4>
                  {slug === 'overview'
                    ? 'Restaurant'
                    : slug === 'menu'
                      ? 'Management'
                      : 'Stock & history'}
                </h4>
              )}
              <a
                href={'#' + slug}
                onClick={() => toggle(false)}
                className={page === slug ? 'active' : ''}
              >
                <Icon />
                {title}
                {slug === 'alerts' && alerts > 0 && <em>{alerts}</em>}
              </a>
            </React.Fragment>
          ))}
        </nav>
        <div className="location">
          <Store />
          <div>
            Pizza kitchen<small>Kathmandu, Nepal</small>
          </div>
        </div>
      </aside>
      <main>
        <header className="row">
          <div className="inline">
            <button className="hamburger" aria-label="Open navigation" onClick={() => toggle(true)}>
              <Menu />
            </button>
            <span className={'live ' + (offline ? 'off' : '')}>
              <i />
              {offline ? 'Offline' : restaurant ? 'Live' : 'Connecting'}
            </span>
            <span className="date">{day(Date.now())} · Kathmandu</span>
          </div>
          <div className="inline">
            <a href="http://127.0.0.1:3000/d/pulse" target="_blank" rel="noreferrer">
              Grafana <ArrowUpRight size={16} />
            </a>
            <button className="bell" aria-label="Low stock alerts" onClick={() => go('alerts')}>
              <Bell size={19} />
              {alerts > 0 && <i />}
            </button>
          </div>
        </header>
        <article>
          <div className="row heading">
            <h1>{title}</h1>
            {action && (
              <button
                className="primary"
                disabled={!restaurant || offline}
                onClick={() => (action === 'order' ? go('pos') : edit(action))}
              >
                <Plus />
                {actions[action]}
              </button>
            )}
          </div>
          {offline && (
            <div role="alert">Connection lost. Showing the last available data. Retrying…</div>
          )}
          {restaurant ? (
            <Page key={page} {...{ restaurant, edit, go, page, period, setPeriod, refresh, offline }} />
          ) : (
            <p>Loading kitchen data…</p>
          )}
        </article>
      </main>
      {modal && <Editor {...modal} close={() => show(null)} done={done} />}
      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
        </div>
      )}
    </>
  )
}
