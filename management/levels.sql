-- Shared, fixed reorder levels in base units. Zero disables alerts. Keep
-- thresholds stable when a recipe changes and the ClickHouse catalog is cached.
CREATE OR REPLACE VIEW reorder_levels AS
SELECT ingredient_id,
       CASE
           WHEN ingredient_name = 'Mozzarella Cheese' THEN 400
           WHEN ingredient_name = 'Pizza Dough' THEN 1000
           WHEN ingredient_name = 'Fresh Basil' THEN 20
           WHEN ingredient_name IN ('Pizza Flour', 'Water', 'Pizza Sauce', 'Boneless Chicken',
                                    'Buff Pepperoni', 'Paneer', 'Red Onion', 'Green Capsicum') THEN 100
           ELSE 0
       END AS minimum
FROM ingredients;
