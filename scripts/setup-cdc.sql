SELECT 'CREATE ROLE pulse_cdc LOGIN REPLICATION'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname='pulse_cdc') \gexec
ALTER ROLE pulse_cdc PASSWORD :'secret';
GRANT USAGE ON SCHEMA public TO pulse_cdc;
GRANT SELECT ON public.inventory_movements TO pulse_cdc;
SELECT 'CREATE PUBLICATION pulse_ledger FOR TABLE public.inventory_movements'
WHERE NOT EXISTS (SELECT FROM pg_publication WHERE pubname='pulse_ledger') \gexec
