-- Run on a disposable database after all initialization scripts.
\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE
    vendor INTEGER;
    po BIGINT;
    batch BIGINT;
    sale BIGINT;
    pizza INTEGER := (SELECT menu_item_id FROM menu_items WHERE item_name = 'Margherita');
    flour INTEGER := (SELECT ingredient_id FROM ingredients WHERE ingredient_name = 'Pizza Flour');
    dough INTEGER := (SELECT ingredient_id FROM ingredients WHERE ingredient_name = 'Pizza Dough');
    cheese INTEGER := (SELECT ingredient_id FROM ingredients WHERE ingredient_name = 'Mozzarella Cheese');
    basil INTEGER := (SELECT ingredient_id FROM ingredients WHERE ingredient_name = 'Fresh Basil');
    water INTEGER := (SELECT ingredient_id FROM ingredients WHERE ingredient_name = 'Water');
    line BIGINT;
    before_rows BIGINT;
BEGIN
    ASSERT (SELECT COUNT(*) FROM recipes) = 18;
    ASSERT (SELECT COUNT(*) FROM menu_items) = 4;
    INSERT INTO suppliers (supplier_name) VALUES ('Test vendor') RETURNING supplier_id INTO vendor;
    INSERT INTO purchases (purchase_ref, supplier_id) VALUES ('PO1', vendor) RETURNING purchase_id INTO po;
    INSERT INTO purchase_items (purchase_id, ingredient_id, ordered_qty, line_cost_npr)
    VALUES (po, flour, 1000, 150), (po, water, 500, 10), (po, cheese, 500, 650),
           (po, basil, 10, 50), (po, (SELECT ingredient_id FROM ingredients WHERE ingredient_name = 'Pizza Sauce'), 500, 200);
    ASSERT NOT EXISTS (SELECT FROM inventory_movements);
    INSERT INTO receipts (delivery_ref, purchase_item_id, received_qty)
    SELECT 'D1', purchase_item_id, ordered_qty FROM purchase_items WHERE ingredient_id <> flour;
    SELECT purchase_item_id INTO line FROM purchase_items WHERE ingredient_id = flour;
    INSERT INTO receipts (delivery_ref, purchase_item_id, received_qty) VALUES ('D1', line, 600);
    ASSERT (SELECT outstanding_qty FROM purchase_progress WHERE purchase_item_id = line) = 400;
    BEGIN
        INSERT INTO receipts (delivery_ref, purchase_item_id, received_qty) VALUES ('D2', line, 401);
        RAISE EXCEPTION 'Over-receipt accepted';
    EXCEPTION WHEN check_violation THEN NULL; END;
    INSERT INTO receipts (delivery_ref, purchase_item_id, received_qty) VALUES ('D2', line, 400);
    BEGIN
        INSERT INTO receipts (delivery_ref, purchase_item_id, received_qty) VALUES ('D2', line, 400);
        RAISE EXCEPTION 'Duplicate delivery accepted';
    EXCEPTION WHEN unique_violation THEN NULL; END;

    INSERT INTO prep_batches (batch_ref, output_ingredient_id, expected_qty)
    VALUES ('B1', dough, 900) RETURNING batch_id INTO batch;
    BEGIN
        UPDATE prep_batches SET actual_qty = 900 WHERE batch_id = batch;
        RAISE EXCEPTION 'Empty batch accepted';
    EXCEPTION WHEN check_violation THEN NULL; END;
    INSERT INTO batch_inputs (batch_id, ingredient_id, quantity)
    VALUES (batch, flour, 600), (batch, water, 300);
    ASSERT (SELECT on_hand FROM inventory_balances WHERE ingredient_id = flour) = 1000;
    UPDATE prep_batches SET actual_qty = 880 WHERE batch_id = batch;
    ASSERT (SELECT on_hand FROM inventory_balances WHERE ingredient_id = flour) = 400;
    ASSERT (SELECT on_hand FROM inventory_balances WHERE ingredient_id = water) = 200;
    BEGIN
        UPDATE prep_batches SET actual_qty = 880 WHERE batch_id = batch;
        RAISE EXCEPTION 'Batch posted twice';
    EXCEPTION WHEN check_violation THEN NULL; END;

    INSERT INTO orders (order_ref) VALUES ('O1') RETURNING order_id INTO sale;
    INSERT INTO order_items (order_id, menu_item_id, portions) VALUES (sale, pizza, 2);
    UPDATE menu_items SET price_npr = 999 WHERE menu_item_id = pizza;
    ASSERT (SELECT total_npr FROM order_totals WHERE order_id = sale) = 1100;
    ASSERT (SELECT on_hand FROM inventory_balances WHERE ingredient_id = dough) = 380;
    ASSERT (SELECT on_hand FROM inventory_balances WHERE ingredient_id = cheese) = 300;
    ASSERT (SELECT on_hand FROM inventory_balances WHERE ingredient_id = basil) = 0;
    ASSERT (SELECT on_hand FROM inventory_balances WHERE ingredient_id = flour) = 400;
    SELECT COUNT(*) INTO before_rows FROM inventory_movements;
    BEGIN
        INSERT INTO orders (order_ref) VALUES ('O2') RETURNING order_id INTO sale;
        INSERT INTO order_items (order_id, menu_item_id, portions) VALUES (sale, pizza, 1);
        RAISE EXCEPTION 'Sold without basil';
    EXCEPTION WHEN check_violation THEN NULL; END;
    ASSERT (SELECT COUNT(*) FROM inventory_movements) = before_rows;
    ASSERT NOT EXISTS (SELECT FROM orders WHERE order_ref = 'O2');

    INSERT INTO waste_logs (waste_ref, ingredient_id, quantity, reason, wasted_at)
    VALUES ('W1', cheese, 20, 'spoiled', '2026-01-01 19:00+00');
    ASSERT (SELECT wasted_qty FROM daily_waste WHERE business_date = DATE '2026-01-02') = 20;
    INSERT INTO stock_counts (count_ref, ingredient_id, counted_qty, counted_by)
    VALUES ('C1', cheese, 270, 'Test');
    INSERT INTO stock_counts (count_ref, ingredient_id, counted_qty, counted_by)
    VALUES ('C2', cheese, 275, 'Test');
    INSERT INTO stock_counts (count_ref, ingredient_id, counted_qty, counted_by)
    VALUES ('C3', cheese, 275, 'Test');
    ASSERT (SELECT expected_qty FROM stock_reconciliation WHERE count_ref = 'C1') = 280;
    ASSERT (SELECT variance_qty FROM stock_reconciliation WHERE count_ref = 'C1') = -10;
    ASSERT (SELECT variance_qty FROM stock_reconciliation WHERE count_ref = 'C2') = 5;
    ASSERT (SELECT variance_qty FROM stock_reconciliation WHERE count_ref = 'C3') = 0;
    ASSERT (SELECT COUNT(*) FROM inventory_movements WHERE count_id IS NOT NULL) = 2;
    ASSERT (SELECT on_hand FROM inventory_balances WHERE ingredient_id = cheese) = 275;
    BEGIN
        DELETE FROM inventory_movements;
        RAISE EXCEPTION 'Deleted history';
    EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
