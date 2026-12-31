BEGIN;

CREATE TABLE public.categories (
    category_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_name TEXT NOT NULL
        CHECK (category_name <> '' AND category_name !~ '^[[:space:]]|[[:space:]]$'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Preserve display spelling while treating Dairy and dairy as the same name.
CREATE UNIQUE INDEX categories_name_ci_key ON public.categories (LOWER(category_name));

CREATE TABLE public.ingredients (
    ingredient_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ingredient_name TEXT NOT NULL
        CHECK (ingredient_name <> '' AND ingredient_name !~ '^[[:space:]]|[[:space:]]$'),
    category_id INTEGER NOT NULL REFERENCES public.categories (category_id) ON DELETE RESTRICT,
    -- Recipes and inventory movements must use this ingredient's base unit.
    base_unit TEXT NOT NULL CHECK (base_unit IN ('g', 'ml', 'piece')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX ingredients_name_ci_key ON public.ingredients (LOWER(ingredient_name));
CREATE INDEX ingredients_category_id_idx ON public.ingredients (category_id);

COMMIT;
