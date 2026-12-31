import React, { useState, useEffect } from 'react'
import { ChefHat, Monitor, Store, ArrowRight } from 'lucide-react'
import { login, logout, restore } from './api/restaurant'
import App from './App'
const accounts = [
  ['manager', 'Manager', Store],
  ['pos', 'POS', Monitor],
  ['kitchen', 'Kitchen', ChefHat],
]
export default function Staff() {
  const [role, setRole] = useState(undefined),
    [choice, choose] = useState('manager'),
    [password, set] = useState(''),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  useEffect(() => {
    const expire = () => {
      setRole(null)
      fail('Session ended. Sign in again.')
    }
    window.addEventListener('staff-expired', expire)
    restore()
      .then(setRole)
      .catch(() => {
        setRole(null)
        fail('Could not connect. Try again.')
      })
    return () => window.removeEventListener('staff-expired', expire)
  }, [])
  async function submit(e) {
    e.preventDefault()
    wait(true)
    fail('')
    try {
      const account = await login(choice, password)
      set('')
      setRole(account)
    } catch (err) {
      fail(err.message)
    } finally {
      wait(false)
    }
  }
  async function leave() {
    try {
      await logout()
      location.hash = ''
      setRole(null)
      fail('')
    } catch {
      alert('Could not confirm sign out. Check the connection and retry.')
    }
  }
  if (role === undefined) return <p>Checking session…</p>
  if (role) return <App role={role} leave={leave} />
  return (
    <div className="signin">
      <form className="panel" onSubmit={submit}>
        <div className="inline">
          <ChefHat color="#b93925" />
          <b>KitchenPulse</b>
        </div>
        <h1>Staff sign in</h1>
        <small>Pizza kitchen · Kathmandu, Nepal</small>
        <div className="accounts">
          {accounts.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              disabled={busy}
              aria-pressed={choice === id}
              onClick={() => {
                choose(id)
                set('')
                fail('')
              }}
            >
              <Icon size={21} />
              {label}
            </button>
          ))}
        </div>
        <input type="hidden" autoComplete="username" name="username" value={choice} />
        <label>
          Password
          <input
            autoComplete="current-password"
            required
            type="password"
            value={password}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
          <ArrowRight size={17} />
        </button>
      </form>
    </div>
  )
}
