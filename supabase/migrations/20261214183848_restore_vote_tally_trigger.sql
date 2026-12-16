-- Restore the live vote_tallies maintenance trigger and reconcile any drift
-- caused while the trigger was absent. Refuse to attach a second implementation
-- if another trigger function already appears to maintain vote_tallies.
begin;

do $migration$
declare
  v_sync_oid oid;
  v_other_trigger text;
  v_existing record;
begin
  v_sync_oid := pg_catalog.to_regprocedure('private.sync_vote_tally()')::oid;
  if v_sync_oid is null then
    raise exception 'private.sync_vote_tally() is missing; refusing to create an incomplete trigger';
  end if;

  if pg_catalog.to_regclass('public.votes') is null
     or pg_catalog.to_regclass('public.vote_tallies') is null
     or pg_catalog.to_regclass('public.voting_options') is null then
    raise exception 'votes, vote_tallies, and voting_options must exist before attaching the tally trigger';
  end if;

  select pg_catalog.format('%I -> %I.%I()', t.tgname, n.nspname, p.proname)
    into v_other_trigger
  from pg_catalog.pg_trigger t
  join pg_catalog.pg_proc p on p.oid = t.tgfoid
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where t.tgrelid = 'public.votes'::regclass
    and not t.tgisinternal
    and t.tgfoid <> v_sync_oid
    and pg_catalog.strpos(
      pg_catalog.lower(pg_catalog.pg_get_functiondef(p.oid)),
      'vote_tallies'
    ) > 0
  limit 1;

  if v_other_trigger is not null then
    raise exception
      'Existing trigger % may already maintain public.vote_tallies; inspect it before applying this migration',
      v_other_trigger;
  end if;

  -- Canonicalize any trigger already attached to this exact function, avoiding duplicates.
  for v_existing in
    select t.tgname
    from pg_catalog.pg_trigger t
    where t.tgrelid = 'public.votes'::regclass
      and not t.tgisinternal
      and t.tgfoid = v_sync_oid
  loop
    execute pg_catalog.format('drop trigger %I on public.votes', v_existing.tgname);
  end loop;

  execute $create_trigger$
    create trigger sync_vote_tally_after_write
    after insert or update or delete on public.votes
    for each row execute function private.sync_vote_tally()
  $create_trigger$;
end;
$migration$;

-- Reconcile existing counters before the new trigger handles subsequent writes.
update public.vote_tallies as tally
set vote_count = (
      select pg_catalog.count(*)::bigint
      from public.votes as vote
      where vote.option_id = tally.option_id
        and vote.status = 'approved'
    ),
    updated_at = pg_catalog.now();

-- Ensure every current voting option has exactly one counter row with the right count.
insert into public.vote_tallies (option_id, proposal_id, vote_count, updated_at)
select
  option.id,
  option.proposal_id,
  (
    select pg_catalog.count(*)::bigint
    from public.votes as vote
    where vote.option_id = option.id
      and vote.status = 'approved'
  ),
  pg_catalog.now()
from public.voting_options as option
on conflict (option_id) do update
set proposal_id = excluded.proposal_id,
    vote_count = excluded.vote_count,
    updated_at = excluded.updated_at;

comment on trigger sync_vote_tally_after_write on public.votes
  is 'Maintains public.vote_tallies whenever a vote is inserted, updated, or deleted.';

commit;
