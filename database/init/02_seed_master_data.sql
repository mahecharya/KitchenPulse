BEGIN;

-- Sample Kathmandu pizza restaurant catalogue. No stock is received here.
CREATE TEMP TABLE seed_ingredients (
    category_name TEXT NOT NULL,
    ingredient_name TEXT PRIMARY KEY,
    base_unit TEXT NOT NULL
) ON COMMIT DROP;

INSERT INTO seed_ingredients (category_name, ingredient_name, base_unit) VALUES
    ('Dairy', 'Mozzarella Cheese', 'g'),
    ('Dairy', 'Parmesan Cheese', 'g'),
    ('Dairy', 'Paneer', 'g'),
    ('Dairy', 'Butter', 'g'),
    ('Vegetables', 'Tomato', 'g'),
    ('Vegetables', 'Red Onion', 'g'),
    ('Vegetables', 'Green Capsicum', 'g'),
    ('Vegetables', 'Button Mushroom', 'g'),
    ('Vegetables', 'Garlic', 'g'),
    ('Vegetables', 'Green Chilli', 'g'),
    ('Meat and Poultry', 'Boneless Chicken', 'g'),
    ('Meat and Poultry', 'Chicken Sausage', 'g'),
    ('Meat and Poultry', 'Buff Pepperoni', 'g'),
    ('Meat and Poultry', 'Egg', 'piece'),
    ('Dry Goods', 'Pizza Flour', 'g'),
    ('Dry Goods', 'Instant Yeast', 'g'),
    ('Dry Goods', 'Salt', 'g'),
    ('Dry Goods', 'Sugar', 'g'),
    ('Dry Goods', 'Semolina', 'g'),
    ('Oils and Sauces', 'Olive Oil', 'ml'),
    ('Oils and Sauces', 'Sunflower Oil', 'ml'),
    ('Oils and Sauces', 'Tomato Puree', 'g'),
    ('Oils and Sauces', 'Barbecue Sauce', 'ml'),
    ('Herbs and Spices', 'Dried Oregano', 'g'),
    ('Herbs and Spices', 'Fresh Basil', 'g'),
    ('Herbs and Spices', 'Chilli Flakes', 'g'),
    ('Herbs and Spices', 'Black Pepper', 'g'),
    ('Preserved Toppings', 'Black Olives', 'g'),
    ('Preserved Toppings', 'Pickled Jalapenos', 'g'),
    ('Preserved Toppings', 'Canned Sweet Corn', 'g');

-- Match the case-insensitive indexes and leave existing master records intact.
INSERT INTO public.categories (category_name)
SELECT DISTINCT category_name FROM seed_ingredients
ON CONFLICT (LOWER(category_name)) DO NOTHING;

-- Resolve IDs by name so the seed works with any identity sequence starting value.
INSERT INTO public.ingredients (ingredient_name, category_id, base_unit)
SELECT s.ingredient_name, c.category_id, s.base_unit
FROM seed_ingredients AS s
JOIN public.categories AS c ON LOWER(c.category_name) = LOWER(s.category_name)
ON CONFLICT (LOWER(ingredient_name)) DO NOTHING;

COMMIT;
