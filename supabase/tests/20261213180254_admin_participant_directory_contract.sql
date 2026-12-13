-- Read-only contract for the paginated P.P.S participant directory RPC.
-- Safe to run against the live schema: metadata-only assertions in a rolled-back transaction.
begin;
do $test$
declare
  v_definition text;
  v_config text[];
  v_signature regprocedure := to_regprocedure(
    'public.admin_list_participants(text,text,text,text,text,boolean,integer,integer)'
  );
begin
  if v_signature is null then
    raise exception 'admin_list_participants RPC is missing';
  end if;

  select pg_get_functiondef(v_signature), p.proconfig
    into v_definition, v_config
  from pg_proc p
  where p.oid = v_signature;

  if has_function_privilege('anon', v_signature, 'EXECUTE') then
    raise exception 'Anonymous users must not execute the participant directory RPC';
  end if;
  if not has_function_privilege('authenticated', v_signature, 'EXECUTE') then
    raise exception 'Authenticated role must execute the participant directory RPC';
  end if;
  if not coalesce(v_config @> array['search_path=""']::text[], false) then
    raise exception 'Participant directory RPC must pin an empty search_path';
  end if;
  if position('SECURITY DEFINER' in upper(v_definition)) = 0
     or position('private.has_any_role' in v_definition) = 0
     or position('auth.uid()' in v_definition) = 0 then
    raise exception 'Participant directory RPC is missing server-side role enforcement';
  end if;
  if position('row_number() over' in lower(v_definition)) = 0
     or position('v_page_size > 100' in lower(v_definition)) = 0
     or position('array_position' in v_definition) = 0 then
    raise exception 'Participant directory RPC must provide bounded pagination and stable group order';
  end if;
  if position('active_user_ids' in v_definition) = 0
     or position('group_counts' in v_definition) = 0
     or position('available_academic_years' in v_definition) = 0 then
    raise exception 'Participant directory RPC summary contract is incomplete';
  end if;
end;
$test$;
rollback;
