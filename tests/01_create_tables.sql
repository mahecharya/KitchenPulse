-- Run against a disposable database. Rolling back rows still advances identity sequences.
BEGIN;

DO $$
DECLARE
    dairy_id INTEGER;
    cheese_id INTEGER;
    created TIMESTAMPTZ;
    bad_name TEXT;
BEGIN
    INSERT INTO public.categories (category_name) VALUES ('Test Dairy')
        RETURNING category_id, created_at INTO dairy_id, created;
    IF dairy_id IS NULL OR created IS DISTINCT FROM CURRENT_TIMESTAMP THEN
        RAISE EXCEPTION 'Missing category defaults';
    END IF;

    INSERT INTO public.ingredients (ingredient_name, category_id, base_unit)
        VALUES ('Test Mozzarella', dairy_id, 'g')
        RETURNING ingredient_id, created_at INTO cheese_id, created;
    IF cheese_id IS NULL OR created IS DISTINCT FROM CURRENT_TIMESTAMP THEN
        RAISE EXCEPTION 'Missing ingredient defaults';
    END IF;

    FOREACH bad_name IN ARRAY ARRAY['', '   ', E'\t', ' Dairy', 'Dairy '] LOOP
        BEGIN
            INSERT INTO public.categories (category_name) VALUES (bad_name);
            RAISE EXCEPTION 'Accepted invalid category name';
        EXCEPTION WHEN check_violation THEN NULL;
        END;
        BEGIN
            INSERT INTO public.ingredients (ingredient_name, category_id, base_unit)
                VALUES (bad_name, dairy_id, 'ml');
            RAISE EXCEPTION 'Accepted invalid ingredient name';
        EXCEPTION WHEN check_violation THEN NULL;
        END;
    END LOOP;

    BEGIN
        INSERT INTO public.categories (category_name) VALUES ('test dairy');
        RAISE EXCEPTION 'Accepted duplicate category';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.ingredients (ingredient_name, category_id, base_unit)
            VALUES ('TEST MOZZARELLA', dairy_id, 'g');
        RAISE EXCEPTION 'Accepted duplicate ingredient';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        UPDATE public.ingredients SET base_unit = 'kg' WHERE ingredient_id = cheese_id;
        RAISE EXCEPTION 'Accepted unsupported unit';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        UPDATE public.ingredients SET category_id = NULL WHERE ingredient_id = cheese_id;
        RAISE EXCEPTION 'Accepted missing category';
    EXCEPTION WHEN not_null_violation THEN NULL;
    END;
    BEGIN
        UPDATE public.ingredients SET category_id = -1 WHERE ingredient_id = cheese_id;
        RAISE EXCEPTION 'Accepted unknown category';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
    BEGIN
        DELETE FROM public.categories WHERE category_id = dairy_id;
        RAISE EXCEPTION 'Deleted a referenced category';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
END $$;

ROLLBACK;
