"""Generate only through the isolated demo's transactional SQL interface."""
import argparse
from pathlib import Path
import subprocess
import time
import uuid

ROOT = Path(__file__).resolve().parents[1]
PIZZAS = ['Margherita', 'Chicken Pizza', 'Paneer Pizza', 'Buff Pepperoni Pizza']


def execute(sql):
    subprocess.run([ROOT / 'scripts/pg', '-q'], input=sql, text=True, check=True)


def sale(ref, pizza, when):
    return f"""
    WITH sold AS (
        INSERT INTO orders (order_ref, sold_at) VALUES ('{ref}', {when})
        RETURNING order_id
    )
    INSERT INTO order_items (order_id, menu_item_id, portions)
    SELECT order_id, menu_item_id, 1 FROM sold CROSS JOIN menu_items
    WHERE item_name = '{pizza}';
    """


def seed():
    # Gate the whole fixture on the purchase reference to keep subsequent starts safe.
    sql = r"""
    BEGIN;
    SET LOCAL TIME ZONE 'Asia/Kathmandu';
    SELECT NOT EXISTS (SELECT FROM purchases WHERE purchase_ref='DEMO-PO') AS fresh \gset
    \if :fresh
    INSERT INTO suppliers (supplier_name) VALUES ('Demo Kathmandu Foods');
    INSERT INTO purchases (purchase_ref, supplier_id, ordered_at)
    SELECT 'DEMO-PO', supplier_id, now()-interval '9 days' FROM suppliers;
    INSERT INTO purchase_items (purchase_id,ingredient_id,ordered_qty,line_cost_npr)
    SELECT purchase_id,ingredient_id,
        CASE ingredient_name WHEN 'Mozzarella Cheese' THEN 1800
                             WHEN 'Pizza Flour' THEN 5000 WHEN 'Water' THEN 3000
                             WHEN 'Fresh Basil' THEN 100 ELSE 2000 END, 800
    FROM purchases CROSS JOIN ingredients
    WHERE purchase_ref='DEMO-PO' AND (ingredient_name IN ('Pizza Flour','Water')
      OR (ingredient_id IN (SELECT ingredient_id FROM recipes) AND ingredient_name <> 'Pizza Dough'));
    INSERT INTO receipts (delivery_ref,purchase_item_id,received_qty,received_at)
    SELECT 'DEMO-D1',purchase_item_id,ordered_qty,now()-interval '8 days'
    FROM purchase_items JOIN purchases USING(purchase_id) WHERE purchase_ref='DEMO-PO';
    INSERT INTO prep_batches (batch_ref,output_ingredient_id,expected_qty,started_at)
    SELECT 'DEMO-B1',ingredient_id,6500,now()-interval '191 hours' FROM ingredients WHERE ingredient_name='Pizza Dough';
    INSERT INTO batch_inputs (batch_id,ingredient_id,quantity)
    SELECT batch_id,ingredient_id,CASE ingredient_name WHEN 'Water' THEN 2500 ELSE 4000 END
    FROM prep_batches CROSS JOIN ingredients
    WHERE batch_ref='DEMO-B1' AND ingredient_name IN ('Pizza Flour','Water');
    UPDATE prep_batches SET actual_qty=6400, completed_at=now()-interval '190 hours' WHERE batch_ref='DEMO-B1';
    """
    for day in range(7, 0, -1):
        for index in range(2):
            sql += sale(f'H-{day}-{index}', PIZZAS[(2*day+index) % 4],
                        f"current_date - {day} + time '{12+index*6}:00'")
    sql += sale('TODAY-1', PIZZAS[0], "now()")
    sql += r"""
    INSERT INTO waste_logs (waste_ref,ingredient_id,quantity,reason)
    SELECT 'DEMO-W1', ingredient_id, 35, 'spoiled' FROM ingredients WHERE ingredient_name='Mozzarella Cheese';
    INSERT INTO stock_counts (count_ref,ingredient_id,counted_qty,counted_by)
    SELECT 'DEMO-C1',ingredient_id,980,'demo' FROM ingredients WHERE ingredient_name='Pizza Flour';
    \endif
    COMMIT;
    """
    execute(sql)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--sales', type=int, default=0)
    parser.add_argument('--interval', type=float, default=2)
    args = parser.parse_args()
    if args.sales < 0 or args.interval < 0:
        parser.error("Use nonnegative arguments")
    seed()
    for i in range(args.sales):
        # Simulate another delivery if the next sale would exhaust any component.
        ref = uuid.uuid4().hex
        pizza = PIZZAS[i % len(PIZZAS)]
        execute(f"""BEGIN;
        INSERT INTO purchases (purchase_ref, supplier_id)
        SELECT '{ref}',supplier_id FROM suppliers WHERE supplier_name='Demo Kathmandu Foods'
        AND EXISTS (SELECT FROM inventory_balances JOIN recipes USING(ingredient_id)
                    JOIN menu_items USING(menu_item_id) WHERE item_name='{pizza}' AND on_hand < quantity);
        INSERT INTO purchase_items (purchase_id,ingredient_id,ordered_qty,line_cost_npr)
        SELECT purchase_id,ingredient_id,quantity*12,500 FROM purchases CROSS JOIN recipes
        JOIN menu_items USING(menu_item_id) JOIN inventory_balances USING(ingredient_id)
        WHERE purchase_ref='{ref}' AND item_name='{pizza}' AND on_hand < quantity;
        INSERT INTO receipts (delivery_ref,purchase_item_id,received_qty)
        SELECT '{ref}',purchase_item_id,ordered_qty FROM purchase_items JOIN purchases USING(purchase_id)
        WHERE purchase_ref='{ref}';
        {sale(ref, pizza, "now()")}
        COMMIT;""")
        print(f'Sold {pizza}', flush=True)
        if i + 1 < args.sales:
            time.sleep(args.interval)
