import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'

const url = 'http://127.0.0.1:8080/'
async function state() {
  const res = await fetch(url + 'api/restaurant')
  assert.equal(res.status, 200)
  return res.json()
}
async function post(action, body, status = 201) {
  const res = await fetch(url + 'api/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-KitchenPulse': 'console' },
    body: JSON.stringify({ ref: crypto.randomUUID(), ...body }),
  })
  const data = await res.json()
  assert.equal(res.status, status, action + ' ' + JSON.stringify(data))
  return data.id
}
for (let i = 0; i < 25; i++) {
  try {
    if ((await fetch(url)).ok) break
  } catch {}
  await wait(400)
}
assert.match(await (await fetch(url)).text(), /KitchenPulse/)
const initial = await state()
assert.equal(initial.stock.length, 33)
const ingredient = (name) => initial.stock.find((x) => x.name === name).id
const flour = ingredient('Pizza Flour'),
  dough = ingredient('Pizza Dough')
const supplier = await post('supplier', { name: 'Test supplier' })
await post('supplier', { id: supplier, name: 'Updated supplier', phone: '123' })
await post('purchase', { id: supplier, lines: [{ id: flour, qty: 900, cost: 120 }] })
const po = (await state()).purchases[0]
assert.equal(po.remaining, 900)
const ref = crypto.randomUUID()
await post('receipt', { id: po.id, qty: 600, ref })
await post('receipt', { id: po.id, qty: 600, ref }, 409)
await post('receipt', { id: po.id, qty: 301 }, 409)
assert.equal((await state()).purchases[0].remaining, 300)
await post('batch', { id: dough, expected: 550, qty: 500, lines: [{ id: flour, qty: 550 }] })
const dish = await post('recipe', {
  name: 'Test flatbread',
  price: 200,
  lines: [{ id: dough, qty: 100 }],
})
await post('order', { lines: [{ id: dish, qty: 1, cost: 199 }] }, 400)
await post(
  'order',
  {
    lines: [
      { id: dish, qty: 2, cost: 200 },
      { id: initial.menu[0].id, qty: 1, cost: initial.menu[0].price },
    ],
  },
  409,
)
assert.equal((await state()).orders.length, 0)
await post('order', { lines: [{ id: dish, qty: 2, cost: 200 }] })
const ticket = (await state()).tickets[0]
assert.equal((await state()).stock.find((i) => i.id === dough).reserved, 200)
await post('waste', { id: dough, qty: 400, reason: 'spoiled' }, 409)
await post('ticket', { id: ticket.id, status: 'New', next: 'Preparing' })
await post('ticket', { id: ticket.id, status: 'Preparing', next: 'Cancelled' }, 409)
await post('recipe', { id: dish, price: 250, active: true, lines: [{ id: dough, qty: 125 }] })
await post('waste', { id: dough, qty: 30, reason: 'spoiled', notes: 'demo' })
await post('count', { id: dough, qty: 265, expected: 300, name: 'Test' }, 400)
await post('count', { id: dough, qty: 265, expected: 270, name: 'Test' })
const d = await state()
assert.equal(d.stock.find((v) => v.id === dough).qty, 265)
assert.equal(d.counts[0].variance, -5)
assert.equal(d.orders[0].total, 400)
assert.equal(d.movements.length, 6)
assert.equal(d.suppliers[0].name, 'Updated supplier')
assert.equal(d.waste[0].reason, 'spoiled')
assert.equal(d.receipts.length, 1)
console.log('Console workflows, rollback, duplicate delivery and stale count checks passed.')
// Both cashiers see enough stock, but only one can reserve 250 of the 265 grams.
const race = await Promise.all(
  [1, 2].map(() =>
    fetch(url + 'api/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-KitchenPulse': 'console' },
      body: JSON.stringify({ ref: crypto.randomUUID(), lines: [{ id: dish, qty: 2, cost: 250 }] }),
    }),
  ),
)
assert.deepEqual(race.map((r) => r.status).sort(), [201, 409])
const winner = await race.find((r) => r.ok).json()
const balance = async () => (await state()).stock.find((i) => i.id === dough)
assert.equal((await balance()).available, 15)
await post('ticket', { id: winner.id, status: 'New', next: 'Cancelled' })
assert.equal((await balance()).available, 265)
assert.equal((await balance()).reserved, 0)
console.log('Concurrent reservations and cancellation passed.')
