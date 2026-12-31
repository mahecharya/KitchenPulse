BEGIN;
CREATE TABLE IF NOT EXISTS kitchen_tickets (
 order_id bigint PRIMARY KEY REFERENCES orders, service text NOT NULL CHECK(service IN ('Dine in','Takeaway')),
 label text NOT NULL CHECK(length(label) BETWEEN 1 AND 60), notes text NOT NULL CHECK(length(notes)<=500),
 status text NOT NULL DEFAULT 'New' CHECK(status IN ('New','Confirmed','Preparing','Ready','Served','Completed','Cancelled')),
 started timestamptz, ready timestamptz,updated_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS allocations (
 order_item_id bigint REFERENCES order_items, ingredient_id int REFERENCES ingredients,
 qty stock_qty NOT NULL CHECK(qty>0), PRIMARY KEY(order_item_id,ingredient_id)
);
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS section text NOT NULL DEFAULT 'Classic pizzas',
 ADD COLUMN IF NOT EXISTS photo text DEFAULT '', ADD COLUMN IF NOT EXISTS description text DEFAULT '',
 ADD COLUMN IF NOT EXISTS choices text DEFAULT '';
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS preferred_supplier integer REFERENCES suppliers(supplier_id);
ALTER TABLE ingredients ADD COLUMN IF NOT EXISTS preferred_supplier integer REFERENCES suppliers(supplier_id);
ALTER TABLE ingredients ADD COLUMN IF NOT EXISTS threshold stock_qty;
ALTER TABLE waste_logs DROP CONSTRAINT IF EXISTS waste_logs_reason_check;
ALTER TABLE waste_logs ADD CHECK(reason IN ('expired','spoiled','spillage','prep_loss','other','over_preparation','mistake','burnt'));
GRANT SELECT,INSERT,UPDATE ON kitchen_tickets TO pulse_console;
GRANT SELECT,INSERT ON allocations TO pulse_console;
GRANT INSERT,UPDATE(threshold,preferred_supplier) ON ingredients TO pulse_console;
CREATE OR REPLACE VIEW held AS
 SELECT a.ingredient_id,sum(a.qty) reserved FROM allocations a JOIN order_items USING(order_item_id)
 JOIN kitchen_tickets USING(order_id) WHERE status IN ('New','Confirmed') GROUP BY a.ingredient_id;
GRANT SELECT ON held TO pulse_console;

-- Lock the same inventory lane for every stock writer, including counts and waste.
CREATE OR REPLACE FUNCTION protect_reserved() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM lock_inventory();
 IF EXISTS (SELECT FROM inventory_balances b JOIN held USING(ingredient_id)
   WHERE b.ingredient_id=NEW.ingredient_id AND b.on_hand+NEW.quantity_delta<reserved)
 THEN RAISE EXCEPTION 'Insufficient stock after reservations' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER protect_reserved BEFORE INSERT ON inventory_movements
 FOR EACH ROW EXECUTE FUNCTION protect_reserved();

CREATE OR REPLACE FUNCTION post_sale() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM lock_inventory();
 IF EXISTS(SELECT FROM kitchen_tickets WHERE order_id=NEW.order_id) THEN
   INSERT INTO allocations SELECT NEW.order_item_id,ingredient_id,quantity*NEW.portions
   FROM recipes WHERE menu_item_id=NEW.menu_item_id;
   IF NOT FOUND OR EXISTS(SELECT FROM held JOIN inventory_balances USING(ingredient_id)
      WHERE reserved>on_hand OR (base_unit='piece' AND reserved<>trunc(reserved)))
   THEN RAISE EXCEPTION 'Insufficient stock or missing recipe' USING ERRCODE='23514'; END IF;
 ELSE
   INSERT INTO inventory_movements(ingredient_id,quantity_delta,occurred_at,order_item_id)
   SELECT ingredient_id,-quantity*NEW.portions,sold_at,NEW.order_item_id FROM recipes CROSS JOIN orders
   WHERE menu_item_id=NEW.menu_item_id AND order_id=NEW.order_id;
   IF NOT FOUND THEN RAISE EXCEPTION 'Missing recipe' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION advance_ticket() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM lock_inventory();
 IF NOT ((OLD.status IN ('New','Confirmed') AND NEW.status IN ('Cancelled','Preparing'))
 OR (OLD.status,NEW.status) IN (('New','Confirmed'),('Preparing','Ready'),('Ready','Served'),('Served','Completed')))
 THEN RAISE EXCEPTION 'Invalid ticket transition' USING ERRCODE='23514'; END IF;
 NEW.updated_at=clock_timestamp();
 IF NEW.status='Preparing' THEN NEW.started=NEW.updated_at; END IF;
 IF NEW.status='Ready' THEN NEW.ready=NEW.updated_at; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER validate_stage BEFORE UPDATE ON kitchen_tickets FOR EACH ROW EXECUTE FUNCTION advance_ticket();
CREATE OR REPLACE FUNCTION issue_stock() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO inventory_movements(ingredient_id,quantity_delta,occurred_at,order_item_id)
 SELECT ingredient_id,-qty,NEW.started,order_item_id FROM allocations JOIN order_items USING(order_item_id)
 WHERE order_id=NEW.order_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Missing allocation' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER issue_ticket AFTER UPDATE ON kitchen_tickets
 FOR EACH ROW WHEN (NEW.status='Preparing') EXECUTE FUNCTION issue_stock();
COMMIT;
