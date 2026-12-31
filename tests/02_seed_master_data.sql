-- Run with psql on a freshly initialized disposable database.
\set ON_ERROR_STOP on
CREATE TEMP TABLE original_categories AS TABLE public.categories;
CREATE TEMP TABLE original_ingredients AS TABLE public.ingredients;

\ir ../database/init/02_seed_master_data.sql
\ir ../database/init/04_seed_menu_and_recipes.sql

DO $$
BEGIN
    IF (SELECT COUNT(*) FROM public.categories) <> 9
        OR (SELECT COUNT(*) FROM public.ingredients) <> 33 THEN
        RAISE EXCEPTION 'Expected 9 categories and 33 ingredients';
    END IF;

    IF EXISTS (TABLE original_categories EXCEPT TABLE public.categories)
        OR EXISTS (TABLE public.categories EXCEPT TABLE original_categories)
        OR EXISTS (TABLE original_ingredients EXCEPT TABLE public.ingredients)
        OR EXISTS (TABLE public.ingredients EXCEPT TABLE original_ingredients) THEN
        RAISE EXCEPTION 'Rerunning the seed changed master data';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.categories AS c
        LEFT JOIN public.ingredients AS i USING (category_id)
        WHERE i.ingredient_id IS NULL
    ) THEN
        RAISE EXCEPTION 'Found an empty category';
    END IF;

    IF EXISTS (
        VALUES ('Paneer', 'Dairy', 'g'), ('Olive Oil', 'Oils and Sauces', 'ml'),
               ('Egg', 'Meat and Poultry', 'piece')
        EXCEPT
        SELECT ingredient_name, category_name, base_unit
        FROM public.ingredients JOIN public.categories USING (category_id)
    ) THEN
        RAISE EXCEPTION 'Unexpected ingredient category or unit';
    END IF;
END $$;
