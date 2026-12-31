BEGIN;

CREATE DOMAIN stock_qty AS NUMERIC(16,3)
    CHECK (VALUE >= 0 AND VALUE <> 'NaN');
CREATE DOMAIN npr_amount AS NUMERIC(14,2)
    CHECK (VALUE >= 0 AND VALUE <> 'NaN');

CREATE TABLE menu_items (
    menu_item_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    item_name TEXT NOT NULL UNIQUE CHECK (BTRIM(item_name) <> ''),
    price_npr npr_amount NOT NULL CHECK (price_npr > 0),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- One row per component of one sellable portion, in the ingredient's base unit.
CREATE TABLE recipes (
    menu_item_id INTEGER REFERENCES menu_items,
    ingredient_id INTEGER REFERENCES ingredients,
    quantity stock_qty NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (menu_item_id, ingredient_id)
);
CREATE INDEX recipes_ingredient_idx ON recipes (ingredient_id);

COMMIT;
