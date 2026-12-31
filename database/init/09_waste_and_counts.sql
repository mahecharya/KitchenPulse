BEGIN;

CREATE TABLE waste_logs (
    waste_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    waste_ref TEXT NOT NULL UNIQUE CHECK (BTRIM(waste_ref) <> ''),
    ingredient_id INTEGER NOT NULL REFERENCES ingredients,
    quantity stock_qty NOT NULL CHECK (quantity > 0),
    reason TEXT NOT NULL CHECK (reason IN ('expired','spoiled','spillage','prep_loss','other')),
    notes TEXT,
    wasted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Each row records a physical count of one ingredient at posting time.
CREATE TABLE stock_counts (
    count_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    count_ref TEXT NOT NULL CHECK (BTRIM(count_ref) <> ''),
    ingredient_id INTEGER NOT NULL REFERENCES ingredients,
    counted_qty stock_qty NOT NULL,
    counted_by TEXT NOT NULL CHECK (BTRIM(counted_by) <> ''),
    counted_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (count_ref, ingredient_id)
);

ALTER TABLE inventory_movements
    ADD COLUMN waste_id BIGINT UNIQUE REFERENCES waste_logs,
    ADD COLUMN count_id BIGINT UNIQUE REFERENCES stock_counts,
    DROP CONSTRAINT movement_source,
    ADD CONSTRAINT movement_source CHECK (
        num_nonnulls(receipt_id, input_id, batch_id, order_item_id, waste_id, count_id) = 1
    ),
    ADD CHECK (waste_id IS NULL OR quantity_delta < 0);

CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON waste_logs FOR EACH ROW EXECUTE FUNCTION reject_change();
CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON stock_counts FOR EACH ROW EXECUTE FUNCTION reject_change();

CREATE FUNCTION post_waste() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO inventory_movements (ingredient_id, quantity_delta, occurred_at, waste_id)
    VALUES (NEW.ingredient_id, -NEW.quantity, NEW.wasted_at, NEW.waste_id);
    RETURN NEW;
END $$;
CREATE TRIGGER deduct_waste AFTER INSERT ON waste_logs FOR EACH ROW EXECUTE FUNCTION post_waste();

CREATE FUNCTION reconcile_stock() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE variance_qty NUMERIC;
BEGIN
    PERFORM lock_inventory();
    SELECT NEW.counted_qty - on_hand INTO STRICT variance_qty
    FROM inventory_balances WHERE ingredient_id = NEW.ingredient_id;
    IF variance_qty <> 0 THEN
        INSERT INTO inventory_movements (ingredient_id, quantity_delta, occurred_at, count_id)
        VALUES (NEW.ingredient_id, variance_qty, NEW.counted_at, NEW.count_id);
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER reconcile AFTER INSERT ON stock_counts FOR EACH ROW EXECUTE FUNCTION reconcile_stock();

CREATE VIEW stock_reconciliation AS
SELECT c.*, c.counted_qty - COALESCE(m.quantity_delta, 0) AS expected_qty,
       COALESCE(m.quantity_delta, 0) AS variance_qty
FROM stock_counts c LEFT JOIN inventory_movements m USING (count_id);

CREATE VIEW daily_waste AS
SELECT (w.wasted_at AT TIME ZONE 'Asia/Kathmandu')::date AS business_date,
       i.ingredient_id, i.ingredient_name, i.base_unit, w.reason, SUM(w.quantity) AS wasted_qty
FROM waste_logs w JOIN ingredients i USING (ingredient_id)
GROUP BY 1, i.ingredient_id, w.reason;

COMMIT;
