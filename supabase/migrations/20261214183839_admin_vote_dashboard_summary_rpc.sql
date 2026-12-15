-- Owner-only, read-only aggregates for the administrative vote dashboard.
-- Keep raw vote rows out of the initial dashboard payload; the review queue is paginated separately.
begin;

create or replace function public.admin_vote_dashboard_summary()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $function$
declare
  v_week_start timestamptz;
  v_summary jsonb;
begin
  if auth.uid() is null
     or not private.has_any_role(array['owner']::public.app_role[]) then
    raise exception 'Insufficient permissions to read the vote dashboard summary.';
  end if;

  -- Use the institution's timezone so daily chart buckets match the P.P.S. calendar.
  v_week_start := (
    pg_catalog.date_trunc('day', now() at time zone 'America/Panama') - interval '6 days'
  ) at time zone 'America/Panama';

  select pg_catalog.jsonb_build_object(
    'total_count',
      (select pg_catalog.count(*) from public.votes),
    'pending_count',
      (select pg_catalog.count(*) from public.votes where status = 'pending'),
    'approved_count',
      coalesce((select pg_catalog.sum(t.vote_count)::bigint from public.vote_tallies t), 0),
    'rejected_count',
      (select pg_catalog.count(*) from public.votes where status = 'rejected'),
    'approved_user_ids',
      coalesce((
        select pg_catalog.jsonb_agg(voters.user_id)
        from (
          select distinct v.user_id
          from public.votes v
          where v.status = 'approved' and v.user_id is not null
          order by v.user_id
        ) as voters
      ), '[]'::jsonb),
    'weekly_approved',
      coalesce((
        select pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object('day', daily.day::text, 'count', daily.vote_count)
          order by daily.day
        )
        from (
          select
            (v.created_at at time zone 'America/Panama')::date as day,
            pg_catalog.count(*) as vote_count
          from public.votes v
          where v.status = 'approved' and v.created_at >= v_week_start
          group by (v.created_at at time zone 'America/Panama')::date
        ) as daily
      ), '[]'::jsonb),
    'approved_by_proposal',
      coalesce((
        select pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object('proposal_id', grouped.proposal_id, 'vote_count', grouped.vote_count)
          order by grouped.proposal_id
        )
        from (
          select t.proposal_id, pg_catalog.sum(t.vote_count)::bigint as vote_count
          from public.vote_tallies t
          group by t.proposal_id
        ) as grouped
      ), '[]'::jsonb)
  )
  into v_summary;

  return v_summary;
end;
$function$;

revoke all on function public.admin_vote_dashboard_summary() from public, anon;
grant execute on function public.admin_vote_dashboard_summary() to authenticated;

commit;
