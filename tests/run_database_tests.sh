#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Isolated, ephemeral database. No project volumes or host ports.
db=$(docker run -d --rm --network none --tmpfs /var/lib/postgresql/data \
    -e POSTGRES_USER=kitchen_admin -e POSTGRES_DB=kitchenpulse \
    -e POSTGRES_PASSWORD="$(openssl rand -hex 16)" \
    -v "$PWD/database/init:/docker-entrypoint-initdb.d:ro" \
    -v "$PWD/database/init:/project/database/init:ro" \
    -v "$PWD/tests:/project/tests:ro" postgres:16 -c wal_level=logical)
trap 'docker stop -t 3 "$db" >/dev/null || true' EXIT
for attempt in {1..40}; do
    if docker exec "$db" pg_isready -h 127.0.0.1 -U kitchen_admin -d kitchenpulse >/dev/null; then break; fi
    sleep 1
done
run_sql() {
    docker exec "$db" psql -X -v ON_ERROR_STOP=1 -U kitchen_admin -d kitchenpulse "$@"
}
run_sql -f /project/tests/01_create_tables.sql -f /project/tests/02_seed_master_data.sql \
    -f /project/tests/03_inventory_flow.sql

# Give the kitchen exactly one pizza. Hold the first sale open while the second tries to post.
run_sql -c "INSERT INTO stock_counts (count_ref,ingredient_id,counted_qty,counted_by)
    SELECT 'opening',ingredient_id,quantity,'test' FROM recipes JOIN menu_items USING(menu_item_id)
    WHERE item_name='Margherita';"
sell="INSERT INTO order_items (order_id,menu_item_id,portions)
      SELECT currval('orders_order_id_seq'),menu_item_id,1 FROM menu_items WHERE item_name='Margherita';"
run_sql -c "BEGIN; INSERT INTO orders(order_ref) VALUES ('first'); $sell SELECT pg_sleep(2); COMMIT;" &
first=$!
for attempt in {1..30}; do
    sleeping=$(run_sql -Atc "SELECT count(*) FROM pg_stat_activity WHERE wait_event='PgSleep'")
    if [[ "$sleeping" == 1 ]]; then break; fi
    sleep 0.1
done
[[ "$sleeping" == 1 ]]
if error=$(run_sql -c "BEGIN; INSERT INTO orders(order_ref) VALUES ('second'); $sell COMMIT;" 2>&1); then
    echo 'Double sale succeeded' >&2
    exit 1
fi
wait "$first"
[[ "$error" == *"Insufficient stock"* ]] || { echo "$error" >&2; exit 1; }
[[ $(run_sql -Atc "SELECT count(*) FROM orders") == 1 ]]
[[ $(run_sql -Atc "SELECT count(*) FROM inventory_balances WHERE on_hand <> 0") == 0 ]]
echo 'All database tests passed, including concurrent sales.'
