BEGIN;

-- Prepared items share the inventory ledger with purchased ingredients.
INSERT INTO categories (category_name) VALUES ('Prepared Foods'), ('Liquids')
ON CONFLICT (LOWER(category_name)) DO NOTHING;

INSERT INTO ingredients (ingredient_name, category_id, base_unit)
SELECT s.name, c.category_id, s.unit
FROM (VALUES ('Pizza Dough', 'g', 'prepared foods'),
             ('Pizza Sauce', 'g', 'prepared foods'),
             ('Water', 'ml', 'liquids')) AS s(name, unit, category)
JOIN categories c ON LOWER(c.category_name) = s.category
ON CONFLICT (LOWER(ingredient_name)) DO NOTHING;

-- Illustrative prices in Nepalese rupees for one standard pizza size.
INSERT INTO menu_items (item_name, price_npr) VALUES
    ('Margherita', 550), ('Paneer Pizza', 700),
    ('Chicken Pizza', 750), ('Buff Pepperoni Pizza', 800)
ON CONFLICT (item_name) DO NOTHING;

WITH portions AS (
    SELECT pizza.name, base.component, base.qty
    FROM (VALUES ('Margherita'), ('Paneer Pizza'), ('Chicken Pizza'),
                 ('Buff Pepperoni Pizza')) AS pizza(name)
    CROSS JOIN (VALUES ('Pizza Dough', 250), ('Pizza Sauce', 60),
                       ('Mozzarella Cheese', 100)) AS base(component, qty)
    UNION ALL
    VALUES ('Margherita', 'Fresh Basil', 5),
           ('Paneer Pizza', 'Paneer', 80), ('Paneer Pizza', 'Green Capsicum', 30),
           ('Chicken Pizza', 'Boneless Chicken', 90), ('Chicken Pizza', 'Red Onion', 30),
           ('Buff Pepperoni Pizza', 'Buff Pepperoni', 70)
)
INSERT INTO recipes (menu_item_id, ingredient_id, quantity)
SELECT m.menu_item_id,
       (SELECT ingredient_id FROM ingredients WHERE LOWER(ingredient_name) = LOWER(p.component)),
       p.qty
FROM portions p JOIN menu_items m ON m.item_name = p.name
ON CONFLICT DO NOTHING;

COMMIT;
