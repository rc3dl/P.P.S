-- P.P.S. · Direct student registration and moderated votes
-- Applied to the PPS Supabase project on 2026-12-12.
-- This migration is additive: legacy registration requests and participant rows are retained.

begin;

alter table public.participants
  add column if not exists second_name text,
  add column if not exists second_last_name text;

alter table public.votes
  add column if not exists status text,
  add column if not exists comment text,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null;

-- Preserve any pre-migration vote history as approved before activating the pending workflow.
update public.votes set status = 'approved' where status is null;

alter table public.votes alter column status set default 'pending';
alter table public.votes alter column status set not null;

alter table public.votes
  drop constraint if exists votes_status_check,
  add constraint votes_status_check
    check (status = any (array['pending','approved','rejected']::text[])),
  drop constraint if exists votes_comment_check,
  add constraint votes_comment_check
    check (
    comment is null
    or (char_length(comment) <= 500 and comment !~ '^[[:space:]]*$')
  );

-- Exact group allow-list. Historical values are left unchanged unless a group is edited.
create or replace function private.enforce_participant_group()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  allowed_groups constant text[] := array[
    'A','B','C','D','E','F','G','H','I','J','K','L','M','N','Ñ',
    'O','P','Q','R','S','T','U','V','W','X','Y'
  ];
begin
  if tg_op = 'INSERT' or new.group_name is distinct from old.group_name then
    if new.group_name is null
       or btrim(new.group_name) <> new.group_name
       or not (new.group_name = any(allowed_groups)) then
      raise exception 'Invalid group. Select one of the configured promotion groups.';
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists validate_participant_group on public.participants;
create trigger validate_participant_group
before insert or update of group_name on public.participants
for each row execute function private.enforce_participant_group();

-- All new participant rows must contain the four identity fields.
-- Existing legacy rows are not updated or backfilled.
create or replace function private.validate_new_participant_identity()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_names text[] := array[
    btrim(coalesce(new.first_name, '')),
    btrim(coalesce(new.second_name, '')),
    btrim(coalesce(new.last_name, '')),
    btrim(coalesce(new.second_last_name, ''))
  ];
  v_name text;
begin
  foreach v_name in array v_names loop
    if v_name = '' then
      raise exception 'All four student name fields are required.';
    end if;
    if char_length(v_name) > 70 then
      raise exception 'Each student name field must contain at most 70 characters.';
    end if;
  end loop;

  new.first_name := v_names[1];
  new.second_name := v_names[2];
  new.last_name := v_names[3];
  new.second_last_name := v_names[4];
  return new;
end;
$function$;

drop trigger if exists validate_new_participant_identity_before_insert on public.participants;
create trigger validate_new_participant_identity_before_insert
before insert on public.participants
for each row execute function private.validate_new_participant_identity();

-- Authenticated students can create/link their own active participant record.
create or replace function private.register_student_participant_impl(
  p_first_name text,
  p_second_name text,
  p_last_name text,
  p_second_last_name text,
  p_group_name text
)
returns public.participants
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_email_confirmed boolean;
  v_group text;
  v_participant public.participants%rowtype;
  v_first_name text := btrim(coalesce(p_first_name, ''));
  v_second_name text := btrim(coalesce(p_second_name, ''));
  v_last_name text := btrim(coalesce(p_last_name, ''));
  v_second_last_name text := btrim(coalesce(p_second_last_name, ''));
begin
  if v_user_id is null then
    raise exception 'Authentication is required to register a student.';
  end if;

  if not exists (
    select 1 from public.user_roles
    where user_id = v_user_id and role = 'student'
  ) then
    raise exception 'Only student accounts can complete student registration.';
  end if;

  select lower(btrim(u.email)), (u.email_confirmed_at is not null)
    into v_email, v_email_confirmed
  from auth.users u
  where u.id = v_user_id;

  if v_email is null or not coalesce(v_email_confirmed, false) then
    raise exception 'Verify your email before completing student registration.';
  end if;

  if v_first_name = '' or v_second_name = '' or v_last_name = '' or v_second_last_name = '' then
    raise exception 'All four name fields are required.';
  end if;

  if char_length(v_first_name) > 70 or char_length(v_second_name) > 70
     or char_length(v_last_name) > 70 or char_length(v_second_last_name) > 70 then
    raise exception 'Each name field must contain at most 70 characters.';
  end if;

  v_group := btrim(coalesce(p_group_name, ''));
  if v_group = 'ñ' then v_group := 'Ñ'; else v_group := upper(v_group); end if;

  if not (v_group = any(array[
    'A','B','C','D','E','F','G','H','I','J','K','L','M','N','Ñ',
    'O','P','Q','R','S','T','U','V','W','X','Y'
  ]::text[])) then
    raise exception 'Invalid group. Select one of the configured promotion groups.';
  end if;

  select * into v_participant
  from public.participants
  where user_id = v_user_id
  for update;

  if v_participant.id is not null then
    if not v_participant.is_active then
      raise exception 'This student record is inactive. Contact the promotion administration.';
    end if;
    return v_participant;
  end if;

  select * into v_participant
  from public.participants
  where email = v_email
  for update;

  if v_participant.id is not null then
    if v_participant.user_id is not null and v_participant.user_id <> v_user_id then
      raise exception 'This email is already linked to another student record.';
    end if;
    if not v_participant.is_active then
      raise exception 'This student record is inactive. Contact the promotion administration.';
    end if;

    -- Link the historical roster row, filling only identity fields that were previously empty.
    -- Existing non-empty names and the historical group are never overwritten.
    update public.participants
    set user_id = v_user_id,
        first_name = coalesce(nullif(btrim(first_name), ''), v_first_name),
        second_name = coalesce(nullif(btrim(second_name), ''), v_second_name),
        last_name = coalesce(nullif(btrim(last_name), ''), v_last_name),
        second_last_name = coalesce(nullif(btrim(second_last_name), ''), v_second_last_name)
    where id = v_participant.id and user_id is null
    returning * into v_participant;

    return v_participant;
  end if;

  insert into public.participants (
    email, first_name, second_name, last_name, second_last_name,
    group_name, user_id, is_active, created_by
  )
  values (
    v_email, v_first_name, v_second_name, v_last_name, v_second_last_name,
    v_group, v_user_id, true, null
  )
  returning * into v_participant;

  return v_participant;
end;
$function$;

revoke all on function private.register_student_participant_impl(text,text,text,text,text) from public, anon;
grant execute on function private.register_student_participant_impl(text,text,text,text,text) to authenticated;

create or replace function public.register_student_participant(
  p_first_name text,
  p_second_name text,
  p_last_name text,
  p_second_last_name text,
  p_group_name text
)
returns public.participants
language sql
security invoker
set search_path = ''
as $function$
  select private.register_student_participant_impl(
    p_first_name, p_second_name, p_last_name, p_second_last_name, p_group_name
  );
$function$;

revoke all on function public.register_student_participant(text,text,text,text,text) from public, anon;
grant execute on function public.register_student_participant(text,text,text,text,text) to authenticated;

-- New votes are always pending. Comments are optional, trimmed and capped at 500 chars.
create or replace function private.guard_vote_insert()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.status := 'pending';
  new.reviewed_at := null;
  new.reviewed_by := null;

  if new.comment is not null then
    if char_length(new.comment) > 500 then
      raise exception 'A vote comment cannot exceed 500 characters.';
    end if;
    if new.comment ~ '^[[:space:]]*$' then
      raise exception 'A comment cannot contain only whitespace.';
    end if;
    new.comment := btrim(new.comment);
  end if;

  return new;
end;
$function$;

drop trigger if exists guard_vote_insert_before_write on public.votes;
create trigger guard_vote_insert_before_write
before insert on public.votes
for each row execute function private.guard_vote_insert();

-- Only approved votes affect aggregated public results.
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

-- Make the aggregate table match the vote statuses after migration.
update public.vote_tallies t
set vote_count = coalesce((
  select count(*)::bigint
  from public.votes v
  where v.option_id = t.option_id and v.status = 'approved'
), 0),
updated_at = now();

insert into public.vote_tallies (option_id, proposal_id, vote_count, updated_at)
select o.id, o.proposal_id,
       (select count(*)::bigint from public.votes v where v.option_id = o.id and v.status = 'approved'),
       now()
from public.voting_options o
where not exists (
  select 1 from public.vote_tallies t where t.option_id = o.id
);

-- The client can only submit its own pending vote; the existing one-vote unique constraint remains.
drop policy if exists "eligible students cast a vote once" on public.votes;
drop policy if exists "eligible students submit pending votes once" on public.votes;
create policy "eligible students submit pending votes once"
on public.votes for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and reviewed_at is null
  and reviewed_by is null
  and private.can_cast_vote(proposal_id, option_id)
);

-- Vote review is Owner-only and only works while the vote is pending.
create or replace function private.review_vote_impl(p_vote_id uuid, p_decision text)
returns public.votes
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_vote public.votes%rowtype;
begin
  if auth.uid() is null
     or not private.has_any_role(array['owner']::public.app_role[]) then
    raise exception 'Insufficient permissions to review votes.';
  end if;

  if p_decision is null or p_decision not in ('approved','rejected') then
    raise exception 'Invalid vote decision.';
  end if;

  select * into v_vote
  from public.votes
  where id = p_vote_id and status = 'pending'
  for update;

  if v_vote.id is null then
    raise exception 'Pending vote not found or already reviewed.';
  end if;

  update public.votes
  set status = p_decision,
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where id = p_vote_id
  returning * into v_vote;

  return v_vote;
end;
$function$;

revoke all on function private.review_vote_impl(uuid,text) from public, anon;
grant execute on function private.review_vote_impl(uuid,text) to authenticated;

create or replace function public.review_vote(p_vote_id uuid, p_decision text)
returns public.votes
language sql
security invoker
set search_path = ''
as $function$
  select private.review_vote_impl(p_vote_id, p_decision);
$function$;

revoke all on function public.review_vote(uuid,text) from public, anon;
grant execute on function public.review_vote(uuid,text) to authenticated;

-- Disable the obsolete manual student-account approval API while retaining its historical rows.
revoke all on function public.review_registration_request(uuid,text) from public, anon, authenticated;
revoke all on function private.review_registration_request_impl(uuid,text) from public, anon, authenticated;

drop policy if exists "own request and staff can read requests" on public.registration_requests;
drop policy if exists "owner deletes requests" on public.registration_requests;
drop policy if exists "staff reviews requests" on public.registration_requests;
drop policy if exists "students submit own registration request" on public.registration_requests;
revoke all on table public.registration_requests from public, anon, authenticated;

-- Trigger functions are not intended to be called through the Data API.
revoke all on function private.enforce_participant_group() from public, anon, authenticated;
revoke all on function private.validate_new_participant_identity() from public, anon, authenticated;
revoke all on function private.guard_vote_insert() from public, anon, authenticated;
revoke all on function private.sync_vote_tally() from public, anon, authenticated;

create index if not exists votes_reviewed_by_idx on public.votes(reviewed_by);

commit;
