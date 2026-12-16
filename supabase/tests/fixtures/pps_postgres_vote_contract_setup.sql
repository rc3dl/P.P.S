\set ON_ERROR_STOP on

-- Minimal PostgreSQL fixture for executing the real P.P.S vote migrations.
create role anon nologin;
create role authenticated nologin;

create schema auth;
create schema private;

create type public.app_role as enum ('owner', 'student');

create function auth.uid()
returns uuid
language sql
stable
as $function$
  select nullif(pg_catalog.current_setting('request.jwt.claim.sub', true), '')::uuid;
$function$;

create function private.has_any_role(p_roles public.app_role[])
returns boolean
language sql
stable
set search_path = ''
as $function$
  select coalesce(pg_catalog.current_setting('pps.test_owner', true) = 'true', false)
     and 'owner'::public.app_role = any(p_roles);
$function$;

grant usage on schema auth, private to authenticated;
grant execute on function auth.uid() to authenticated;
grant execute on function private.has_any_role(public.app_role[]) to authenticated;

create table public.voting_options (
  id uuid primary key,
  proposal_id uuid not null
);

create table public.votes (
  id uuid primary key,
  user_id uuid,
  proposal_id uuid not null,
  option_id uuid not null references public.voting_options(id),
  status text not null check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default pg_catalog.now()
);

create table public.vote_tallies (
  option_id uuid primary key references public.voting_options(id),
  proposal_id uuid not null,
  vote_count bigint not null default 0,
  updated_at timestamptz not null default pg_catalog.now()
);

grant select on public.votes, public.vote_tallies to authenticated;

-- Mirror the trigger function from the original versioned migration.
create or replace function private.sync_vote_tally()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'INSERT' then
    if new.status = 'approved' then
      insert into public.vote_tallies (option_id, proposal_id, vote_count, updated_at)
      values (new.option_id, new.proposal_id, 1, now())
      on conflict (option_id) do update
        set vote_count = public.vote_tallies.vote_count + 1,
            updated_at = now();
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if old.status = 'approved' then
      update public.vote_tallies
      set vote_count = greatest(vote_count - 1, 0), updated_at = now()
      where option_id = old.option_id;
    end if;
    return old;
  else
    if old.status = 'approved'
       and (new.status <> 'approved' or old.option_id is distinct from new.option_id) then
      update public.vote_tallies
      set vote_count = greatest(vote_count - 1, 0), updated_at = now()
      where option_id = old.option_id;
    end if;

    if new.status = 'approved'
       and (old.status <> 'approved' or old.option_id is distinct from new.option_id) then
      insert into public.vote_tallies (option_id, proposal_id, vote_count, updated_at)
      values (new.option_id, new.proposal_id, 1, now())
      on conflict (option_id) do update
        set vote_count = public.vote_tallies.vote_count + 1,
            updated_at = now();
    end if;
    return new;
  end if;
end;
$function$;

insert into public.voting_options (id, proposal_id) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002');

insert into public.votes (id, user_id, proposal_id, option_id, status) values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'approved'),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002',
   '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'pending'),
  ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003',
   '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'rejected');

-- Seed a deliberately stale counter. The correction migration must reconcile it.
insert into public.vote_tallies (option_id, proposal_id, vote_count) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 99);
