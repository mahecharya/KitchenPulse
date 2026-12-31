BEGIN;
SELECT 'CREATE ROLE pulse_console LOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname='pulse_console') \gexec
ALTER ROLE pulse_console PASSWORD :'secret';
GRANT USAGE ON SCHEMA public TO pulse_console;
GRANT SELECT ON categories,ingredients,inventory_balances,reorder_levels,menu_items,recipes,
    suppliers,purchases,purchase_progress,purchase_items,receipts,orders,order_items,order_totals,
    waste_logs,stock_counts,stock_reconciliation,prep_batches,batch_inputs,inventory_movements TO pulse_console;
GRANT INSERT ON suppliers,purchases,purchase_items,receipts,menu_items,recipes,orders,order_items,
    batch_inputs,prep_batches,waste_logs,stock_counts,inventory_movements TO pulse_console;
GRANT UPDATE ON suppliers,menu_items,prep_batches TO pulse_console;
GRANT DELETE ON recipes TO pulse_console;
COMMIT;
