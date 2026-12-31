-- One-time demo extension. Never overwrite subsequent recipe edits.
BEGIN;
SELECT NOT EXISTS(SELECT FROM purchases WHERE purchase_ref='KP-MENU-01') AS install \gset
\if :install
INSERT INTO ingredients(ingredient_name,category_id,base_unit,threshold)
SELECT n,category_id,u,100 FROM (VALUES
 ('Rocket','Vegetables','g'),('Prosciutto','Meat and Poultry','g'),('Stracciatella','Dairy','g'),
 ('Bacon','Meat and Poultry','g'),('Parsley','Herbs and Spices','g'),('Ham','Meat and Poultry','g'),
 ('Pineapple','Preserved Toppings','g'),('Chicken Wings','Meat and Poultry','g'),
 ('Fries','Prepared Foods','g'),('Lemon Juice','Liquids','ml'),('Brewed Tea','Liquids','ml'),
 ('Mint','Herbs and Spices','g'),('Garlic Dip','Oils and Sauces','ml'),
 ('Chicken Pepperoni','Meat and Poultry','g'),('Salami','Meat and Poultry','g'),
 ('Sourdough Base','Prepared Foods','g'),('Napoli Sauce','Prepared Foods','g'),
 ('Fior di Latte','Dairy','g')) s(n,c,u) JOIN categories ON category_name=c
ON CONFLICT DO NOTHING;
UPDATE menu_items SET section='Vegetarian pizzas' WHERE item_name='Paneer Pizza';
CREATE TEMP TABLE dishes(name text,price int,section text,parts jsonb) ON COMMIT DROP;
INSERT INTO dishes VALUES
('Mushrurama',1050,'Vegetarian pizzas','{"Button Mushroom":80,"Rocket":12}'),
('Prosciutto Party',1450,'Signature pizzas','{"Prosciutto":65,"Stracciatella":45,"Rocket":10}'),
('Spicy Bacon',1195,'Signature pizzas','{"Bacon":65,"Pickled Jalapenos":20,"Parsley":4}'),
('Aloha',1195,'Signature pizzas','{"Ham":60,"Pineapple":65,"Parsley":4,"Fior di Latte":30}'),
('Chicken Pepperoni',1195,'Classic pizzas','{"Chicken Pepperoni":65,"Fresh Basil":5}'),
('Diavola',1225,'Signature pizzas','{"Salami":65,"Red Onion":30,"Chilli Flakes":3}'),
('Smokey BBQ Wings',720,'Sides','{"Chicken Wings":300,"Barbecue Sauce":40}'),
('French Fries',365,'Sides','{"Fries":180,"Salt":2,"Sunflower Oil":15}'),
('Lemon Iced Tea',395,'Beverages','{"Brewed Tea":250,"Lemon Juice":15,"Sugar":12}'),
('Blended Mint Lemonade',395,'Beverages','{"Water":250,"Mint":8,"Lemon Juice":35,"Sugar":20}'),
('Garlic Dip',95,'Dips & extras','{"Garlic Dip":45}'),
('Extra Mozzarella',250,'Dips & extras','{"Mozzarella Cheese":50}'),
('Black Olives',150,'Dips & extras','{"Black Olives":25}'),
('BBQ Dip',95,'Dips & extras','{"Barbecue Sauce":45}');
UPDATE dishes SET parts=parts||'{"Sourdough Base":250,"Napoli Sauce":60,"Mozzarella Cheese":85}' WHERE section LIKE '%pizzas';
WITH added AS (INSERT INTO menu_items(item_name,price_npr,section)
 SELECT name,price,section FROM dishes ON CONFLICT DO NOTHING RETURNING *)
INSERT INTO recipes SELECT menu_item_id,ingredient_id,value::numeric FROM added JOIN dishes ON name=item_name
 CROSS JOIN LATERAL jsonb_each_text(parts) JOIN ingredients ON ingredient_name=key;
INSERT INTO suppliers(supplier_name) VALUES('Demo Pantry') ON CONFLICT DO NOTHING;
INSERT INTO purchases(purchase_ref,supplier_id) SELECT 'KP-MENU-01',supplier_id FROM suppliers WHERE supplier_name='Demo Pantry';
INSERT INTO purchase_items(purchase_id,ingredient_id,ordered_qty,line_cost_npr)
 SELECT purchase_id,ingredient_id,greatest(0,ceil(sum(quantity)*5-on_hand)),round(greatest(0,ceil(sum(quantity)*5-on_hand))*0.75,2)
 FROM purchases CROSS JOIN recipes JOIN inventory_balances USING(ingredient_id)
 WHERE purchase_ref='KP-MENU-01' GROUP BY purchase_id,ingredient_id,on_hand HAVING sum(quantity)*5>on_hand;
INSERT INTO receipts(delivery_ref,purchase_item_id,received_qty)
 SELECT 'KP-MENU-01',purchase_item_id,ordered_qty FROM purchases JOIN purchase_items USING(purchase_id) WHERE purchase_ref='KP-MENU-01';
\endif
COMMIT;
