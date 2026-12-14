-- Use caller privileges so staff remain subject to the existing participants RLS policies.
-- The role check remains server-side; group normalization is local and search_path stays empty.
-- Server-side, role-gated participant directory query for P.P.S administration.
-- Read-only RPC: no participant rows are inserted, updated or deleted.
-- Pagination, filtering, counts and stable sorting are performed by PostgreSQL.

begin;

create or replace function public.admin_list_participants(
  p_search text default null,
  p_academic_year text default null,
  p_group_name text default null,
  p_status text default 'all',
  p_sort_by text default 'group',
  p_sort_ascending boolean default true,
  p_page integer default 1,
  p_page_size integer default 50
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $function$
declare
  v_search_key text := nullif(translate(lower(btrim(coalesce(p_search, ''))), 'áéíóúü', 'aeiouu'), '');
  v_academic_year text := nullif(btrim(coalesce(p_academic_year, '')), '');
  v_group text := case
    when p_group_name is null or btrim(p_group_name) = '' then null
    when p_group_name ~* '^(?:12[[:space:]]*[°º]?[[:space:]]*)?([A-YÑ])$' then upper((pg_catalog.regexp_match(p_group_name, '^(?:12[[:space:]]*[°º]?[[:space:]]*)?([A-YÑ])$', 'i'))[1])
    else null
  end;
  v_status text := lower(btrim(coalesce(p_status, 'all')));
  v_sort_by text := lower(btrim(coalesce(p_sort_by, 'group')));
  v_page integer := coalesce(p_page, 1);
  v_page_size integer := coalesce(p_page_size, 50);
  v_result jsonb;
begin
  if auth.uid() is null
     or not private.has_any_role(array['owner','coowner','admin']::public.app_role[]) then
    raise exception 'Insufficient permissions to list institutional participants.';
  end if;
  if v_status not in ('all', 'active', 'inactive') then
    raise exception 'Invalid participant status filter.';
  end if;
  if v_sort_by not in ('group', 'name', 'grade', 'status', 'created_at') then
    raise exception 'Invalid participant sort field.';
  end if;
  if v_page < 1 or v_page_size < 1 or v_page_size > 100 then
    raise exception 'Invalid participant pagination parameters.';
  end if;
  if p_group_name is not null and btrim(p_group_name) <> '' and v_group is null then
    raise exception 'Invalid institutional group filter.';
  end if;
  if v_academic_year = '12º' then
    v_academic_year := '12°';
  end if;

  with base as materialized (
    select
      p.id, p.email, p.first_name, p.second_name, p.last_name, p.second_last_name,
      coalesce(
        nullif(btrim(p.academic_year), ''),
        case when p.group_name ~* '^12[[:space:]]*[°º]?[[:space:]]*[A-YÑ]$' then '12°' else null end
      ) as academic_year,
      p.group_name,
      case
        when p.group_name ~* '^(?:12[[:space:]]*[°º]?[[:space:]]*)?([A-YÑ])$' then upper((pg_catalog.regexp_match(p.group_name, '^(?:12[[:space:]]*[°º]?[[:space:]]*)?([A-YÑ])$', 'i'))[1])
        else null
      end as normalized_group,
      p.user_id, p.is_active, p.created_at,
      translate(lower(concat_ws(' ', p.first_name, p.second_name, p.last_name, p.second_last_name, p.email, p.group_name)), 'áéíóúü', 'aeiouu') as search_key,
      translate(lower(concat_ws(' ', p.first_name, p.second_name, p.last_name, p.second_last_name)), 'áéíóúü', 'aeiouu') as sort_name
    from public.participants p
  ),
  filtered as materialized (
    select b.* from base b
    where (v_search_key is null or pg_catalog.strpos(b.search_key, v_search_key) > 0)
      and (v_academic_year is null or b.academic_year = v_academic_year)
      and (v_group is null or b.normalized_group = v_group)
  ),
  status_filtered as materialized (
    select f.* from filtered f
    where v_status = 'all'
       or (v_status = 'active' and f.is_active = true)
       or (v_status = 'inactive' and f.is_active = false)
  ),
  ordered as (
    select sf.*,
      row_number() over (
        order by
          case when v_sort_by = 'group' and p_sort_ascending then pg_catalog.array_position(array['A','B','C','D','E','F','G','H','I','J','K','L','M','N','Ñ','O','P','Q','R','S','T','U','V','W','X','Y']::text[], sf.normalized_group) end asc nulls last,
          case when v_sort_by = 'group' and not p_sort_ascending then pg_catalog.array_position(array['A','B','C','D','E','F','G','H','I','J','K','L','M','N','Ñ','O','P','Q','R','S','T','U','V','W','X','Y']::text[], sf.normalized_group) end desc nulls last,
          case when v_sort_by = 'group' and p_sort_ascending then sf.sort_name end asc nulls last,
          case when v_sort_by = 'group' and not p_sort_ascending then sf.sort_name end desc nulls last,
          case when v_sort_by = 'name' and p_sort_ascending then sf.sort_name end asc nulls last,
          case when v_sort_by = 'name' and not p_sort_ascending then sf.sort_name end desc nulls last,
          case when v_sort_by = 'grade' and p_sort_ascending then nullif(pg_catalog.regexp_replace(sf.academic_year, '[°º]', '', 'g'), '')::integer end asc nulls last,
          case when v_sort_by = 'grade' and not p_sort_ascending then nullif(pg_catalog.regexp_replace(sf.academic_year, '[°º]', '', 'g'), '')::integer end desc nulls last,
          case when v_sort_by = 'status' and p_sort_ascending then sf.is_active end asc nulls last,
          case when v_sort_by = 'status' and not p_sort_ascending then sf.is_active end desc nulls last,
          case when v_sort_by = 'created_at' and p_sort_ascending then sf.created_at end asc nulls last,
          case when v_sort_by = 'created_at' and not p_sort_ascending then sf.created_at end desc nulls last,
          sf.id asc
      ) as row_position
    from status_filtered sf
  ),
  counts as (
    select
      count(*) filter (where v_status = 'all' or (v_status = 'active' and f.is_active = true) or (v_status = 'inactive' and f.is_active = false)) as total_count,
      count(*) filter (where f.is_active = true) as active_count,
      count(*) filter (where f.is_active = false) as inactive_count
    from filtered f
  ),
  active_by_group as (
    select b.normalized_group as label, count(*) as value
    from base b where b.is_active = true and b.normalized_group is not null
    group by b.normalized_group
  ),
  available_years as (
    select distinct b.academic_year as value from base b where b.academic_year is not null
  )
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'email', o.email, 'first_name', o.first_name, 'second_name', o.second_name,
        'last_name', o.last_name, 'second_last_name', o.second_last_name, 'academic_year', o.academic_year,
        'group_name', o.group_name, 'user_id', o.user_id, 'is_active', o.is_active, 'created_at', o.created_at
      ) order by o.row_position)
      from ordered o
      where o.row_position between ((v_page - 1) * v_page_size + 1) and (v_page * v_page_size)
    ), '[]'::jsonb),
    'total_count', (select c.total_count from counts c),
    'active_count', (select c.active_count from counts c),
    'inactive_count', (select c.inactive_count from counts c),
    'active_user_ids', coalesce((
      select jsonb_agg(b.user_id order by b.user_id) from base b where b.is_active = true and b.user_id is not null
    ), '[]'::jsonb),
    'group_counts', coalesce((
      select jsonb_agg(jsonb_build_object('label', g.label, 'value', g.value)
        order by pg_catalog.array_position(array['A','B','C','D','E','F','G','H','I','J','K','L','M','N','Ñ','O','P','Q','R','S','T','U','V','W','X','Y']::text[], g.label))
      from active_by_group g
    ), '[]'::jsonb),
    'available_academic_years', coalesce((
      select jsonb_agg(y.value order by nullif(pg_catalog.regexp_replace(y.value, '[°º]', '', 'g'), '')::integer)
      from available_years y
    ), '[]'::jsonb),
    'page', v_page, 'page_size', v_page_size
  ) into v_result;

  return v_result;
end;
$function$;

revoke all on function public.admin_list_participants(text,text,text,text,text,boolean,integer,integer) from public, anon;
grant execute on function public.admin_list_participants(text,text,text,text,text,boolean,integer,integer) to authenticated;

commit;
