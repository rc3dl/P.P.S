begin;

do $contract$
declare
  v_trigger_count integer;
  v_tgtype integer;
  v_enabled "char";
begin
  select pg_catalog.count(*), pg_catalog.min(t.tgtype), pg_catalog.min(t.tgenabled)
    into v_trigger_count, v_tgtype, v_enabled
  from pg_catalog.pg_trigger t
  where t.tgrelid = 'public.votes'::regclass
    and not t.tgisinternal
    and t.tgfoid = 'private.sync_vote_tally()'::regprocedure;

  if v_trigger_count <> 1 then
    raise exception 'expected exactly one public.votes trigger for private.sync_vote_tally(), found %',
      v_trigger_count;
  end if;

  -- tgtype bits: ROW=1, BEFORE=2, INSERT=4, DELETE=8, UPDATE=16.
  if (v_tgtype & 1) <> 1
     or (v_tgtype & 2) <> 0
     or (v_tgtype & 4) <> 4
     or (v_tgtype & 8) <> 8
     or (v_tgtype & 16) <> 16
     or v_enabled <> 'O' then
    raise exception 'vote tally trigger must be enabled AFTER EACH ROW for INSERT, UPDATE, DELETE; tgtype %, enabled %',
      v_tgtype, v_enabled;
  end if;
end;
$contract$;

rollback;
