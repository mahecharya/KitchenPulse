# KitchenPulse inventory workflow

The schema targets a single restaurant. Quantities use g, ml or pieces, with up to three decimal places. Monetary amounts use NPR with two decimal places. The menu prices and recipe portions are examples to review with the kitchen. Dough and pizza sauce are stocked ingredients, so both can be purchased or prepared.

## Run the examples safely

Run `./tests/run_database_tests.sh` from the repository root with Docker running. It starts a disposable PostgreSQL 16 instance, initializes all scripts in filename order, runs the tests and removes that instance. See [the worked transaction](../tests/03_inventory_flow.sql) for each insert and assertion.

Compose initializes SQL files only on a fresh data volume. The existing development database has already been upgraded through 09. Keep the volume. Apply only new numbered scripts to existing databases in order with psql and ON_ERROR_STOP. Files 02 and 04 are additive seeds and preserve existing values.

## How stock changes

| Action | Write | Stock effect |
|---|---|---|
| Order supplies | suppliers → purchases → purchase_items | None until received |
| Receive a delivery | receipts | Add received quantity, up to the outstanding amount |
| Prepare food | prep_batches → batch_inputs → set actual_qty | Deduct all actual inputs and add measured output together |
| Fulfil a sale | orders → order_items | Copy current price and deduct each recipe quantity times portions |
| Record waste | waste_logs | Deduct discarded stock by ingredient and reason |
| Count stock | stock_counts | Add the difference between physical and recorded stock |

Use one transaction per business operation, including the order header and all its lines. Use stable business references on retries. Duplicate references raise a unique violation. Check the original record before retrying. Capture batch inputs once per ingredient and finish with an update such as the following.

```sql
UPDATE prep_batches
SET actual_qty = 880
WHERE batch_ref = 'B1' AND actual_qty IS NULL
RETURNING batch_id, expected_qty, actual_qty, completed_at;
```

A 900 g expected yield and 880 g actual yield produce 880 g of available stock. The 20 g shortfall is a yield variance. Only log waste separately when discarding stock still on hand. A second deduction for the same loss would understate inventory.

## Verify the result

```sql
SELECT ingredient_name, on_hand, base_unit
FROM inventory_balances ORDER BY ingredient_name;

SELECT count_ref, ingredient_name, expected_qty, counted_qty, variance_qty
FROM stock_reconciliation JOIN ingredients USING (ingredient_id)
ORDER BY count_id DESC;

SELECT * FROM daily_waste ORDER BY business_date DESC;
SELECT * FROM purchase_progress WHERE outstanding_qty > 0;
SELECT * FROM order_totals;
```

For example, two Margheritas use 200 g of mozzarella. Starting at 500 g, discarding 20 g after the sale leaves 280 g. A count of 270 g posts a −10 g adjustment. An exact match keeps the count record and creates no movement.

## Design boundaries

- Each inventory_movements row points to one source. Its signed delta preserves consumption even when a recipe changes later. Use movement_id to deduplicate downstream. Flink should consume the posted movements without deducting a sale again.
- The ledger is append-only for normal SQL writes. Use a new physical count for a balance correction. Refunds, financial reversals, cancellations, and tracking which batch supplied a sale are outside this schema.
- Post at READ COMMITTED. A transaction advisory lock serializes inventory writes for this single kitchen. Keep transactions short. Balances are calculated from ledger history. Benchmark before scaling to multiple restaurants.
- Counts reconcile against stock at posting time. Pause physical movements during a count and post immediately. Backdated transactions do not replay later counts. Waste reports group by Kathmandu calendar date.
- Only fulfilled orders belong here. Menu changes apply to future sales. Update a recipe as a single transaction. Store opening quantities through a physical count or actual receipts.
- The local owner account is for development. Before deployment use restricted writer roles and separate CDC credentials. Trigger checks do not protect against a privileged administrator.
