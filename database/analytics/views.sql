CREATE DATABASE IF NOT EXISTS kitchen;
CREATE TABLE IF NOT EXISTS kitchen.events (
    movement_id UInt64, ingredient_id UInt32, delta Decimal(16,3),
    event_ms Int64, kind LowCardinality(String), source_id UInt64
) ENGINE = ReplacingMergeTree ORDER BY movement_id;

CREATE TABLE IF NOT EXISTS kitchen.catalog (
    ingredient_id UInt32, name String, unit String, minimum Decimal(16,3)
) ENGINE = ReplacingMergeTree ORDER BY ingredient_id;

-- Deduplicate immediately, including before asynchronous part merges.
CREATE OR REPLACE VIEW kitchen.ledger AS
SELECT *, fromUnixTimestamp64Milli(event_ms, 'Asia/Kathmandu') AS happened
FROM kitchen.events FINAL;

CREATE OR REPLACE VIEW kitchen.stock AS
SELECT c.ingredient_id AS ingredient_id, c.name AS name, c.unit AS unit, c.minimum AS minimum,
       sum(e.delta) AS balance, minimum > 0 AND balance <= minimum AS low
FROM (SELECT * FROM kitchen.catalog FINAL) c
LEFT JOIN kitchen.ledger e ON c.ingredient_id = e.ingredient_id
GROUP BY c.ingredient_id, c.name, c.unit, c.minimum;

-- Include zero-sale days. Today's incomplete business day is excluded.
CREATE OR REPLACE VIEW kitchen.forecast AS
WITH toDate(now('Asia/Kathmandu')) AS today_local
SELECT ingredient_id, round(-sum(delta) / 7, 2) AS daily_demand
FROM kitchen.ledger
WHERE kind = 'sale' AND toDate(happened) >= today_local - 7 AND toDate(happened) < today_local
GROUP BY ingredient_id;
