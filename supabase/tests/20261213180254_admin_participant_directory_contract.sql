-- Read-only contract for the caller-privilege P.P.S participant directory RPC.
-- Metadata-only assertions; all checks run in a rolled-back transaction.
begin;
do $test$
declare
  v_definition text;
  v_normalized_definition text;
  v_config text[];
  v_is_definer boolean;
  v_signature regprocedure := to_regprocedure(
    'public.admin_list_participants(text,text,text,text,text,boolean,integer,integer)'
  );
begin
  if v_signature is null then
    raise exception 'admin_list_participants RPC is missing';
  end if;

  select pg_get_functiondef(v_signature), p.proconfig, p.prosecdef
    into v_definition, v_config, v_is_definer
  from pg_proc p
  where p.oid = v_signature;

  v_normalized_definition := regexp_replace(lower(v_definition), '[[:space:]]+', ' ', 'g');

  if has_function_privilege('anon', v_signature, 'EXECUTE') then
    raise exception 'Anonymous users must not execute the participant directory RPC';
  end if;
  if not has_function_privilege('authenticated', v_signature, 'EXECUTE') then
    raise exception 'Authenticated role must execute the participant directory RPC';
  end if;
  if v_is_definer then
    raise exception 'Participant directory RPC must use SECURITY INVOKER privileges';
  end if;
  if not coalesce(v_config @> array['search_path=""']::text[], false) then
    raise exception 'Participant directory RPC must pin an empty search_path';
  end if;
  if position('private.has_any_role' in v_definition) = 0
     or position('auth.uid()' in v_definition) = 0
     or position('private.normalize_student_group' in v_definition) > 0 then
    raise exception 'Participant directory RPC is missing its explicit role check or still relies on a private group helper';
  end if;
  if not has_table_privilege('authenticated', 'public.participants', 'SELECT')
     or not has_table_privilege('authenticated', 'public.user_roles', 'SELECT')
     or not (select relrowsecurity from pg_class where oid = 'public.participants'::regclass) then
    raise exception 'Invoker RPC must rely on authenticated SELECT grants and participant RLS';
  end if;
  if position('row_number() over' in lower(v_definition)) = 0
     or position('v_page_size > 100' in lower(v_definition)) = 0
     or position('array_position' in lower(v_definition)) = 0 then
    raise exception 'Participant directory RPC must provide bounded pagination and stable group order';
  end if;
  if position('case when v_sort_by = ''group'' and p_sort_ascending then sf.sort_name end asc nulls last' in v_normalized_definition) = 0
     or position('case when v_sort_by = ''group'' and not p_sort_ascending then sf.sort_name end desc nulls last' in v_normalized_definition) = 0 then
    raise exception 'Participant directory group order must use the normalized participant name as its secondary key';
  end if;
  if position('active_user_ids' in v_definition) = 0
     or position('group_counts' in v_definition) = 0
     or position('available_academic_years' in v_definition) = 0 then
    raise exception 'Participant directory RPC summary contract is incomplete';
  end if;
end;
$test$;
rollback;
