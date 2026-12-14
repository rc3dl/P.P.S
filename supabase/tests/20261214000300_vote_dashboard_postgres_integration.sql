begin;

-- The migration must repair stale pre-existing counters and create the missing row.
do $baseline$
begin
  if (select vote_count from public.vote_tallies
      where option_id = '20000000-0000-4000-8000-000000000001') <> 1 then
    raise exception 'existing tally was not reconciled to the approved vote count';
  end if;

  if (select vote_count from public.vote_tallies
      where option_id = '20000000-0000-4000-8000-000000000002') <> 0 then
    raise exception 'missing tally row for a voting option was not created';
  end if;
end;
$baseline$;

-- Execute the read-only Owner RPC as the authenticated role, not as postgres.
set local role authenticated;
select pg_catalog.set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
select pg_catalog.set_config('pps.test_owner', 'true', true);

do $rpc$
declare
  v_summary jsonb;
begin
  v_summary := public.admin_vote_dashboard_summary();

  if v_summary->>'total_count' <> '3'
     or v_summary->>'pending_count' <> '1'
     or v_summary->>'approved_count' <> '1'
     or v_summary->>'rejected_count' <> '1' then
    raise exception 'RPC returned incorrect vote totals: %', v_summary;
  end if;

  if pg_catalog.jsonb_array_length(v_summary->'approved_user_ids') <> 1
     or pg_catalog.jsonb_array_length(v_summary->'weekly_approved') <> 1
     or pg_catalog.jsonb_array_length(v_summary->'approved_by_proposal') <> 2
     or v_summary #>> '{approved_by_proposal,0,vote_count}' <> '1'
     or v_summary #>> '{approved_by_proposal,1,vote_count}' <> '0' then
    raise exception 'RPC returned incorrect aggregate arrays: %', v_summary;
  end if;
end;
$rpc$;

reset role;

-- An authenticated but non-Owner user must be rejected by the function itself.
set local role authenticated;
select pg_catalog.set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000002', true);
select pg_catalog.set_config('pps.test_owner', 'false', true);

do $denial$
declare
  v_denied boolean := false;
begin
  begin
    perform public.admin_vote_dashboard_summary();
  exception when sqlstate 'P0001' then
    if sqlerrm not like 'Insufficient permissions%' then
      raise;
    end if;
    v_denied := true;
  end;

  if not v_denied then
    raise exception 'non-Owner authenticated user unexpectedly read the vote summary';
  end if;
end;
$denial$;

reset role;

-- INSERT: only approved votes increment a tally.
insert into public.votes (id, user_id, proposal_id, option_id, status) values
  ('40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004',
   '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'approved');

do $insert_check$
begin
  if (select vote_count from public.vote_tallies
      where option_id = '20000000-0000-4000-8000-000000000001') <> 2 then
    raise exception 'approved INSERT did not increment the tally exactly once';
  end if;
end;
$insert_check$;

-- UPDATE: approval/rejection transitions and option changes update both sides.
update public.votes set status = 'rejected'
where id = '40000000-0000-4000-8000-000000000004';

update public.votes set status = 'approved'
where id = '40000000-0000-4000-8000-000000000002';

update public.votes
set option_id = '20000000-0000-4000-8000-000000000002',
    proposal_id = '10000000-0000-4000-8000-000000000002'
where id = '40000000-0000-4000-8000-000000000002';

do $update_check$
begin
  if (select vote_count from public.vote_tallies
      where option_id = '20000000-0000-4000-8000-000000000001') <> 1 then
    raise exception 'approved status/option UPDATE did not decrement the old tally';
  end if;

  if (select vote_count from public.vote_tallies
      where option_id = '20000000-0000-4000-8000-000000000002') <> 1 then
    raise exception 'approved option UPDATE did not increment the new tally';
  end if;
end;
$update_check$;

-- DELETE: an approved vote decrements the current option only.
delete from public.votes where id = '40000000-0000-4000-8000-000000000002';
delete from public.votes where id = '40000000-0000-4000-8000-000000000004';

do $delete_check$
begin
  if (select vote_count from public.vote_tallies
      where option_id = '20000000-0000-4000-8000-000000000001') <> 1
     or (select vote_count from public.vote_tallies
         where option_id = '20000000-0000-4000-8000-000000000002') <> 0 then
    raise exception 'DELETE did not leave the approved vote tallies consistent';
  end if;
end;
$delete_check$;

rollback;
