BEGIN;

-- Each movement has exactly one source. A sale can consume multiple ingredients.
CREATE TABLE inventory_movements (
    movement_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ingredient_id INTEGER NOT NULL REFERENCES ingredients,
    quantity_delta NUMERIC(16,3) NOT NULL CHECK (quantity_delta <> 0 AND quantity_delta <> 'NaN'),
    occurred_at TIMESTAMPTZ NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    receipt_id BIGINT UNIQUE REFERENCES receipts,
    input_id BIGINT UNIQUE REFERENCES batch_inputs,
    batch_id BIGINT UNIQUE REFERENCES prep_batches,
    order_item_id BIGINT REFERENCES order_items,
    UNIQUE (order_item_id, ingredient_id),
    CONSTRAINT movement_source CHECK (num_nonnulls(receipt_id, input_id, batch_id, order_item_id) = 1),
    CHECK (receipt_id IS NULL OR quantity_delta > 0),
    CHECK (batch_id IS NULL OR quantity_delta > 0),
    CHECK (input_id IS NULL OR quantity_delta < 0),
    CHECK (order_item_id IS NULL OR quantity_delta < 0)
);
CREATE INDEX movement_history_idx ON inventory_movements (ingredient_id, movement_id);

CREATE VIEW inventory_balances AS
SELECT i.ingredient_id, i.ingredient_name, i.base_unit, COALESCE(SUM(m.quantity_delta), 0) AS on_hand
FROM ingredients i LEFT JOIN inventory_movements m USING (ingredient_id)
GROUP BY i.ingredient_id;

-- Serialize posting for this single restaurant. Each subsequent query sees the
-- previous writer's commit under READ COMMITTED, including for physical counts.
CREATE FUNCTION lock_inventory() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Post inventory at READ COMMITTED isolation';
    END IF;
    PERFORM pg_advisory_xact_lock(42001, 1);
END $$;

CREATE FUNCTION reject_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION '% records are immutable', TG_TABLE_NAME USING ERRCODE = '23514';
END $$;

DO $$
DECLARE t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['purchases','purchase_items','receipts','batch_inputs',
                             'orders','order_items','inventory_movements'] LOOP
        EXECUTE format('CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON %I
                        FOR EACH ROW EXECUTE FUNCTION reject_change()', t);
    END LOOP;
END $$;

CREATE TRIGGER fixed_unit BEFORE UPDATE OF base_unit ON ingredients
FOR EACH ROW WHEN (OLD.base_unit IS DISTINCT FROM NEW.base_unit) EXECUTE FUNCTION reject_change();

CREATE FUNCTION validate_movement() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE balance NUMERIC; unit TEXT;
BEGIN
    IF pg_trigger_depth() = 1 THEN
        RAISE EXCEPTION 'Post inventory through a source record' USING ERRCODE = '23514';
    END IF;
    PERFORM lock_inventory();
    SELECT on_hand, base_unit INTO STRICT balance, unit
    FROM inventory_balances WHERE ingredient_id = NEW.ingredient_id;
    IF balance + NEW.quantity_delta < 0 THEN
        RAISE EXCEPTION 'Insufficient stock for ingredient %', NEW.ingredient_id USING ERRCODE = '23514';
    END IF;
    IF unit = 'piece' AND NEW.quantity_delta <> TRUNC(NEW.quantity_delta) THEN
        RAISE EXCEPTION 'Pieces must be whole' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER check_movement BEFORE INSERT ON inventory_movements
FOR EACH ROW EXECUTE FUNCTION validate_movement();

CREATE FUNCTION post_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE line purchase_progress%ROWTYPE;
BEGIN
    PERFORM lock_inventory();
    SELECT * INTO STRICT line FROM purchase_progress WHERE purchase_item_id = NEW.purchase_item_id;
    IF line.outstanding_qty < 0 THEN
        RAISE EXCEPTION 'Receipt exceeds ordered quantity' USING ERRCODE = '23514';
    END IF;
    INSERT INTO inventory_movements (ingredient_id, quantity_delta, occurred_at, receipt_id)
    VALUES (line.ingredient_id, NEW.received_qty, NEW.received_at, NEW.receipt_id);
    RETURN NEW;
END $$;
CREATE TRIGGER receive_stock AFTER INSERT ON receipts FOR EACH ROW EXECUTE FUNCTION post_receipt();

CREATE FUNCTION validate_batch_input() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE batch prep_batches%ROWTYPE;
BEGIN
    SELECT * INTO STRICT batch FROM prep_batches WHERE batch_id = NEW.batch_id FOR UPDATE;
    IF batch.actual_qty IS NOT NULL OR batch.output_ingredient_id = NEW.ingredient_id THEN
        RAISE EXCEPTION 'Closed batch or recursive input' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER check_input BEFORE INSERT ON batch_inputs
FOR EACH ROW EXECUTE FUNCTION validate_batch_input();

CREATE FUNCTION complete_batch() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.actual_qty IS NOT NULL OR NEW.completed_at IS NOT NULL THEN
            RAISE EXCEPTION 'Create a draft batch first' USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;
    IF OLD.actual_qty IS NOT NULL OR NEW.actual_qty IS NULL OR
       (NEW.batch_id, NEW.batch_ref, NEW.output_ingredient_id, NEW.expected_qty, NEW.started_at)
       IS DISTINCT FROM
       (OLD.batch_id, OLD.batch_ref, OLD.output_ingredient_id, OLD.expected_qty, OLD.started_at) THEN
        RAISE EXCEPTION 'Only draft batch completion is allowed' USING ERRCODE = '23514';
    END IF;
    NEW.completed_at := COALESCE(NEW.completed_at, clock_timestamp());
    PERFORM lock_inventory();
    INSERT INTO inventory_movements (ingredient_id, quantity_delta, occurred_at, input_id)
    SELECT ingredient_id, -quantity, NEW.completed_at, input_id FROM batch_inputs WHERE batch_id = OLD.batch_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Batch requires inputs' USING ERRCODE = '23514';
    END IF;
    INSERT INTO inventory_movements (ingredient_id, quantity_delta, occurred_at, batch_id)
    VALUES (NEW.output_ingredient_id, NEW.actual_qty, NEW.completed_at, OLD.batch_id);
    RETURN NEW;
END $$;
CREATE TRIGGER finish_batch BEFORE INSERT OR UPDATE ON prep_batches
FOR EACH ROW EXECUTE FUNCTION complete_batch();
CREATE TRIGGER keep_batch BEFORE DELETE ON prep_batches FOR EACH ROW EXECUTE FUNCTION reject_change();

CREATE FUNCTION price_sale() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    SELECT price_npr INTO NEW.unit_price_npr FROM menu_items
    WHERE menu_item_id = NEW.menu_item_id AND active;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Unknown or inactive menu item' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER set_price BEFORE INSERT ON order_items FOR EACH ROW EXECUTE FUNCTION price_sale();

CREATE FUNCTION post_sale() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    PERFORM lock_inventory();
    INSERT INTO inventory_movements (ingredient_id, quantity_delta, occurred_at, order_item_id)
    SELECT r.ingredient_id, -r.quantity * NEW.portions, o.sold_at, NEW.order_item_id
    FROM recipes r CROSS JOIN orders o
    WHERE r.menu_item_id = NEW.menu_item_id AND o.order_id = NEW.order_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Cannot sell without a recipe' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER consume_recipe AFTER INSERT ON order_items FOR EACH ROW EXECUTE FUNCTION post_sale();

COMMIT;
