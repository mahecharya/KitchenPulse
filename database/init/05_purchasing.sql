BEGIN;

CREATE TABLE suppliers (
    supplier_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_name TEXT NOT NULL UNIQUE CHECK (BTRIM(supplier_name) <> ''),
    phone TEXT
);

CREATE TABLE purchases (
    purchase_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    purchase_ref TEXT NOT NULL UNIQUE CHECK (BTRIM(purchase_ref) <> ''),
    supplier_id INTEGER NOT NULL REFERENCES suppliers,
    ordered_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE purchase_items (
    purchase_item_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    purchase_id BIGINT NOT NULL REFERENCES purchases,
    ingredient_id INTEGER NOT NULL REFERENCES ingredients,
    ordered_qty stock_qty NOT NULL CHECK (ordered_qty > 0),
    line_cost_npr npr_amount NOT NULL,
    UNIQUE (purchase_id, ingredient_id)
);

-- Each delivery can cover several lines. One line can arrive in several deliveries.
CREATE TABLE receipts (
    receipt_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    delivery_ref TEXT NOT NULL CHECK (BTRIM(delivery_ref) <> ''),
    purchase_item_id BIGINT NOT NULL REFERENCES purchase_items,
    received_qty stock_qty NOT NULL CHECK (received_qty > 0),
    received_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (purchase_item_id, delivery_ref)
);

CREATE VIEW purchase_progress AS
SELECT p.purchase_item_id, p.purchase_id, p.ingredient_id, p.ordered_qty,
       COALESCE(SUM(r.received_qty), 0) AS received_qty,
       p.ordered_qty - COALESCE(SUM(r.received_qty), 0) AS outstanding_qty
FROM purchase_items p LEFT JOIN receipts r USING (purchase_item_id)
GROUP BY p.purchase_item_id;

COMMIT;
