BEGIN;

-- Insert the batch and inputs, then set actual_qty once to post the batch.
CREATE TABLE prep_batches (
    batch_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    batch_ref TEXT NOT NULL UNIQUE CHECK (BTRIM(batch_ref) <> ''),
    output_ingredient_id INTEGER NOT NULL REFERENCES ingredients,
    expected_qty stock_qty NOT NULL CHECK (expected_qty > 0),
    actual_qty stock_qty CHECK (actual_qty > 0),
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ CHECK (completed_at >= started_at),
    CHECK ((actual_qty IS NULL) = (completed_at IS NULL))
);

CREATE TABLE batch_inputs (
    input_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    batch_id BIGINT NOT NULL REFERENCES prep_batches,
    ingredient_id INTEGER NOT NULL REFERENCES ingredients,
    quantity stock_qty NOT NULL CHECK (quantity > 0),
    UNIQUE (batch_id, ingredient_id)
);

COMMIT;
