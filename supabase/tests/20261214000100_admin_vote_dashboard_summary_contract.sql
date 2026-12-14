-- Read-only security contract for the Owner vote dashboard summary.
begin;

do $contract$
declare
  v_function oid;
  v_definition text;
  v_security_definer boolean;
  v_volatility "char";
  v_config text[];
begin
  select p.oid, p.prosecdef, p.provolatile, p.proconfig,
         pg_catalog.pg_get_functiondef(p.oid)
    into v_function, v_security_definer, v_volatility, v_config, v_definition
  from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'admin_vote_dashboard_summary'
    and p.pronargs = 0;

  if v_function is null then
    raise exception 'admin_vote_dashboard_summary() is missing';
  end if;

  if v_security_definer then
    raise exception 'admin_vote_dashboard_summary() must use invoker security';
  end if;

  if v_volatility <> 's' then
    raise exception 'admin_vote_dashboard_summary() must be STABLE';
  end if;

  if pg_catalog.position('private.has_any_role' in v_definition) = 0
     or pg_catalog.position('array[''owner'']' in pg_catalog.lower(v_definition)) = 0 then
    raise exception 'admin_vote_dashboard_summary() must enforce the Owner role inside the database';
  end if;

  if not (coalesce(v_config, array[]::text[]) @> array['search_path=""']) then
    raise exception 'admin_vote_dashboard_summary() must set an empty search_path in pg_proc.proconfig';
  end if;

  if pg_catalog.has_function_privilege('anon', v_function, 'EXECUTE') then
    raise exception 'anon must not execute admin_vote_dashboard_summary()';
  end if;

  if not pg_catalog.has_function_privilege('authenticated', v_function, 'EXECUTE') then
    raise exception 'authenticated must execute the role-gated RPC';
  end if;

  if pg_catalog.position('america/panama' in pg_catalog.lower(v_definition)) = 0
     or pg_catalog.position('approved_by_proposal' in pg_catalog.lower(v_definition)) = 0
     or pg_catalog.position('approved_user_ids' in pg_catalog.lower(v_definition)) = 0
     or pg_catalog.position('weekly_approved' in pg_catalog.lower(v_definition)) = 0 then
    raise exception 'vote summary fields and institutional timezone are required';
  end if;
end;
$contract$;

rollback;
