# Follow one Margherita through KitchenPulse

Use a terminal at the repository root. Start the demo once with `./scripts/start.sh`. Keep [Grafana](http://127.0.0.1:3000/d/pulse) and [Flink](http://127.0.0.1:8081) open. Each lesson below gives you an observation you can verify before continuing.

## 1. Predict the stock change

```bash
scripts/pg -c "SELECT ingredient_name,quantity,base_unit,on_hand
 FROM recipes JOIN menu_items USING(menu_item_id)
 JOIN inventory_balances USING(ingredient_id)
 WHERE item_name='Margherita' ORDER BY ingredient_name"
```

Write down the four balances. Predict the result after one sale. The recipe calls for 250 g dough, 60 g sauce, 100 g mozzarella and 5 g basil. The kitchen already consumed flour while making dough. Deducting flour at sale time as well would count it twice.

## 2. Trace one transaction

```bash
python3 data-generator/demo.py --sales 1
scripts/pg -c "SELECT movement_id,order_item_id,ingredient_name,quantity_delta
 FROM inventory_movements JOIN ingredients USING(ingredient_id)
 WHERE order_item_id=(SELECT max(order_item_id) FROM order_items)"
```

Expect four negative movements sharing one order line. Compare with your prediction. If an ingredient was short, [the generator](../data-generator/demo.py) first received twelve portions of that ingredient. Inspect receipts to explain any increase. The generator repeats its seed safely using the DEMO-PO reference. Each requested sale is new.

Read [the ledger functions](../database/init/08_inventory_ledger.sql) starting at post_sale. The trigger multiplies portion count by recipe quantity. validate_movement checks the current balance under a transaction lock. PostgreSQL rolls back all deductions when one would make stock negative. Try the isolated [transaction tests](../tests/03_inventory_flow.sql) to see this failure.

## 3. Find the boundary between SQL and streaming

```bash
scripts/pg -c "SELECT * FROM pg_publication_tables WHERE pubname='pulse_ledger'"
scripts/pg -c "SELECT slot_name,plugin,active,confirmed_flush_lsn FROM pg_replication_slots"
```

The publication names the ledger. The slot holds the replication position. The initial snapshot includes existing rows. Logical decoding supplies subsequent committed changes. In [Capture.java](../src/main/java/np/kitchenpulse/Capture.java), find tableList, slotName and decodingPluginName. The capture job writes the raw envelope to Kafka and checkpoints progress. Decimal values travel as strings to preserve precision.

## 4. Read one retained Kafka message

```bash
scripts/demo exec -T kafka /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server kafka:9092 --topic inventory.movements.v1 \
  --from-beginning --max-messages 1 --timeout-ms 10000
```

This reads the oldest retained event. Find op, after.movement_id, quantity_delta and the populated source ID. A snapshot read uses r and a new insert uses c. Compare that ID with PostgreSQL. Kafka offsets identify positions in a partition. movement_id identifies a business movement even after replay.

## 5. Understand event time

Read [ProcessLedger.java](../src/main/java/np/kitchenpulse/ProcessLedger.java). decode turns the non-null source key into receipt, batch, input, sale, count or waste. BigDecimal preserves the exact quantity. occurred_at determines the business minute. recorded_at tells you when PostgreSQL recorded the movement.

```bash
scripts/demo logs taskmanager | grep 'Sale demand' | tail
```

The diagnostic branch groups by ingredient and sums unique sale movements in one-minute windows. Its watermark trails the largest observed event time by five seconds. An idle stream can leave the latest window open. Send another sale in a later minute to advance it. Late records still reach ClickHouse through the independent durable branch.

## 6. Prove replay safety

```bash
tests/replay.sh
scripts/ch -q 'SELECT count(),uniqExact(movement_id) FROM kitchen.events'
scripts/ch -q 'SELECT count() FROM kitchen.ledger'
```

At-least-once delivery permits duplicates. The raw table may show an extra row until parts merge. The ledger view uses FINAL so one movement contributes once immediately. Read [the analytical SQL](../database/analytics/views.sql). Explain why summing raw rows directly could overstate stock after replay.

## 7. Interpret the dashboard

```bash
scripts/ch -q 'SELECT name,unit,balance,minimum FROM kitchen.stock WHERE low'
scripts/ch -q 'SELECT name,daily_demand FROM kitchen.stock JOIN kitchen.forecast USING(ingredient_id)'
```

One sale line creates several movements. The sales panel counts distinct order line IDs. Two portions on a single line still count as one line. Waste stays grouped by ingredient and unit. Current stock ignores the dashboard time picker. Historical panels follow the selected range.

For the fresh fixture, two pizzas per day use 500 g of dough. The estimate for tomorrow is total recipe consumption over seven complete Kathmandu days divided by seven. A day with no sales contributes zero. The forecast changes as old days leave the window. A short history biases it downward.

## 8. Practice operations

Use Flink's Checkpoints tab to find the last completed checkpoint. Stop and start with the README commands. Submit another sale and run `python3 tests/stream.py`. Compare its results with [Prometheus](http://127.0.0.1:9090/alerts). An ingredient at or below its enabled threshold should trigger a local alert after the scrape and evaluation delay. The optional [Airflow DAG](../airflow/dags/quality.py) checks the two jobs and analytical data once a day.

Interview practice: What happens if ClickHouse accepts a write just before Flink fails to checkpoint? Which identifier protects the balance? Why can a late sale appear in ClickHouse but be missing from a closed minute window? What would you change before adding a second restaurant?
