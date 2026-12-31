#!/usr/bin/env bash
# Exercise the actual Express image with an ephemeral, network-isolated database.
set -euo pipefail
cd "$(dirname "$0")/.."
image=$(docker build -q -f backend/Dockerfile .)
password=$(openssl rand -hex 20)
pg=$(docker run -d --rm --network none --tmpfs /var/lib/postgresql/data \
  -e POSTGRES_USER=kitchen_admin -e POSTGRES_DB=kitchenpulse \
  -e POSTGRES_PASSWORD="$(openssl rand -hex 20)" \
  -v "$PWD/database/init:/docker-entrypoint-initdb.d:ro" postgres:16 -c wal_level=logical)
app=
cleanup() {
  if [[ -n "$app" ]]; then docker stop -t 2 "$app" >/dev/null || true; fi
  docker stop -t 2 "$pg" >/dev/null || true
}
trap cleanup EXIT
for i in {1..45}; do
  if docker exec "$pg" pg_isready -h 127.0.0.1 -U kitchen_admin -d kitchenpulse >/dev/null; then break; fi
  sleep 1
done
for sql in database/console/levels.sql database/console/setup.sql database/console/tickets.sql; do
  docker exec -i "$pg" psql -Xq -U kitchen_admin -d kitchenpulse -v ON_ERROR_STOP=1 -v secret="$password" < "$sql"
done
app=$(docker run -d --rm --network "container:$pg" -e PGHOST=127.0.0.1 -e PGDATABASE=kitchenpulse \
  -e STAFF_MANAGER="$(openssl rand -hex 16)" -e STAFF_POS="$(openssl rand -hex 16)" -e STAFF_KITCHEN="$(openssl rand -hex 16)" \
  -e PGUSER=pulse_console -e PGPASSWORD="$password" "$image")
docker exec -i "$app" node --input-type=module < tests/console.mjs
# Re-running console setup must preserve recipes and avoid duplicate deliveries.
for pass in 1 2; do
  docker exec -i "$pg" psql -Xq -U kitchen_admin -d kitchenpulse -v ON_ERROR_STOP=1 < database/console/menu.sql
done
docker exec -i "$app" node --input-type=module <<'JS'
import assert from 'node:assert/strict'
const login=await fetch('http://127.0.0.1:8080/api/login',{method:'POST',headers:{'Content-Type':'application/json','X-KitchenPulse':'console'},body:JSON.stringify({role:'manager',password:process.env.STAFF_MANAGER})})
const headers={'X-Station':(await login.json()).id,cookie:login.headers.get('set-cookie').split(';')[0]}
const state = await (await fetch('http://127.0.0.1:8080/api/restaurant',{headers})).json()
assert.equal(state.stock.length, 52) // Includes one custom ingredient.
assert.equal(state.menu.length, 19) // Includes the test flatbread.
assert.ok(state.menu.every(m => state.recipes.some(line => line.dish === m.id)))
console.log('Expanded menu and repeat installation passed.')
JS
