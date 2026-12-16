-- P.P.S least-privilege hardening for public Data API table privileges.
-- Revoke only administrative table capabilities that the client application does not use.
-- Existing SELECT/INSERT/UPDATE/DELETE grants and all RLS policies remain unchanged.
-- Prepared for an isolated P.P.S Preview environment; do not apply to production
-- without a separate, explicit human approval for that operation.

begin;

do $migration$
declare
  v_table record;
begin
  for v_table in
    select n.nspname as schema_name, c.relname as table_name
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
    order by c.relname
  loop
    execute format(
      'revoke truncate, references, trigger, maintain on table %I.%I from anon, authenticated',
      v_table.schema_name,
      v_table.table_name
    );
  end loop;
end;
$migration$;

-- Future tables created by the project's postgres migration owner must not
-- inherit the same excess Data API privileges.
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated;

commit;
