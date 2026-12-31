BEGIN;

-- These are fulfilled sales. Insert the header and all lines in one transaction.
CREATE TABLE orders (
    order_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_ref TEXT NOT NULL UNIQUE CHECK (BTRIM(order_ref) <> ''),
    sold_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE order_items (
    order_item_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders,
    menu_item_id INTEGER NOT NULL REFERENCES menu_items,
    portions INTEGER NOT NULL CHECK (portions > 0),
    unit_price_npr npr_amount NOT NULL,
    UNIQUE (order_id, menu_item_id)
);

CREATE VIEW order_totals AS
SELECT order_id, SUM(portions * unit_price_npr) AS total_npr
FROM order_items GROUP BY order_id;

COMMIT;
