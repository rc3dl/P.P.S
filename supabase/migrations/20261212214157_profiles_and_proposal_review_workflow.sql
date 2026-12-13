-- P.P.S secure participant profiles and proposal review workflow.
-- Apply only to an isolated P.P.S preview branch first.
-- Do not apply this migration to production without explicit human authorization.

begin;

alter table public.participants
  add column if not exists academic_year text;

do $migration$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.participants'::regclass
      and conname = 'participants_academic_year_format'
  ) then
    alter table public.participants
      add constraint participants_academic_year_format
      check (academic_year is null or academic_year ~ '^[0-9]{1,2}[°º]?$') not valid;
  end if;
end;
$migration$;

alter table public.participants
  validate constraint participants_academic_year_format;

alter table public.voting_proposals
  add column if not exists submitted_at timestamptz,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists review_note text;

do $migration$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.voting_proposals'::regclass
      and conname = 'voting_proposals_review_note_length'
  ) then
    alter table public.voting_proposals
      add constraint voting_proposals_review_note_length
      check (review_note is null or char_length(review_note) <= 1000) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.voting_proposals'::regclass
      and conname = 'voting_proposals_public_states_have_no_review_note'
  ) then
    alter table public.voting_proposals
      add constraint voting_proposals_public_states_have_no_review_note
      check (status not in ('approved','open','closed') or review_note is null) not valid;
  end if;

  if exists (
    select 1 from public.voting_proposals
    where status not in (
      'draft','pending_review','changes_requested','approved','rejected','open','closed'
    )
  ) then
    raise exception 'Unknown existing proposal status found; resolve it before adding the review lifecycle.';
  end if;
end;
$migration$;

alter table public.voting_proposals
  validate constraint voting_proposals_review_note_length;
alter table public.voting_proposals
  validate constraint voting_proposals_public_states_have_no_review_note;


alter table public.voting_proposals
  drop constraint if exists voting_proposals_status_check;

alter table public.voting_proposals
  add constraint voting_proposals_status_check
  check (status = any (array[
    'draft'::text,
    'pending_review'::text,
    'changes_requested'::text,
    'approved'::text,
    'rejected'::text,
    'open'::text,
    'closed'::text
  ]));

do $migration$
begin
  if exists (
    select 1
    from public.user_roles
    where role = 'admin'
    group by role
    having count(*) > 1
  ) then
    raise exception 'More than one Admin role exists. Resolve this before enforcing the institutional Admin limit.';
  end if;

  if exists (
    select 1
    from public.admin_invites
    where role = 'admin' and claimed_at is null
    group by role
    having count(*) > 1
  ) then
    raise exception 'More than one pending Admin invitation exists. Resolve this before enforcing the institutional Admin limit.';
  end if;
end;
$migration$;

create unique index if not exists user_roles_single_institutional_admin_idx
  on public.user_roles ((role))
  where role = 'admin';

create unique index if not exists admin_invites_single_pending_admin_idx
  on public.admin_invites ((role))
  where role = 'admin' and claimed_at is null;

create or replace function private.normalize_student_group(p_value text)
returns text
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_raw text := upper(btrim(coalesce(p_value, '')));
  v_match text[];
begin
  if v_raw = '' then
    return null;
  end if;

  v_match := regexp_match(
    v_raw,
    '^(12[[:space:]]*[°º]?[[:space:]]*)?([A-YÑ])$'
  );

  if v_match is null or v_match[2] is null then
    return null;
  end if;

  if v_match[2] <> all(array[
    'A','B','C','D','E','F','G','H','I','J','K','L','M',
    'N','Ñ','O','P','Q','R','S','T','U','V','W','X','Y'
  ]::text[]) then
    return null;
  end if;

  return v_match[2];
end;
$function$;

revoke all on function private.normalize_student_group(text) from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.update_own_student_profile_impl(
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
  v_first_name text := btrim(coalesce(p_first_name, ''));
  v_second_name text := nullif(btrim(coalesce(p_second_name, '')), '');
  v_last_name text := btrim(coalesce(p_last_name, ''));
  v_second_last_name text := nullif(btrim(coalesce(p_second_last_name, '')), '');
  v_group text := private.normalize_student_group(p_group_name);
  v_participant public.participants%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication is required to edit a student profile.';
  end if;

  if not exists (
    select 1 from public.user_roles
    where user_id = v_user_id and role = 'student'
  ) then
    raise exception 'Only student accounts can use self-service profile editing.';
  end if;

  if v_first_name = '' or v_last_name = '' then
    raise exception 'First name and first surname are required.';
  end if;

  if char_length(v_first_name) > 70
     or char_length(coalesce(v_second_name, '')) > 70
     or char_length(v_last_name) > 70
     or char_length(coalesce(v_second_last_name, '')) > 70 then
    raise exception 'Each name field must contain at most 70 characters.';
  end if;

  if v_group is null then
    raise exception 'Select a valid institutional group from A to Y, including Ñ.';
  end if;

  select * into v_participant
  from public.participants
  where user_id = v_user_id and is_active = true
  for update;

  if v_participant.id is null then
    raise exception 'An active participant record linked to this account was not found.';
  end if;

  update public.participants
  set first_name = v_first_name,
      second_name = v_second_name,
      last_name = v_last_name,
      second_last_name = v_second_last_name,
      group_name = v_group
  where id = v_participant.id
  returning * into v_participant;

  return v_participant;
end;
$function$;

revoke all on function private.update_own_student_profile_impl(text, text, text, text, text) from public, anon, authenticated;
grant execute on function private.update_own_student_profile_impl(text, text, text, text, text) to authenticated;

create or replace function public.update_own_student_profile(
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
  select private.update_own_student_profile_impl(
    p_first_name, p_second_name, p_last_name, p_second_last_name, p_group_name
  );
$function$;

revoke all on function public.update_own_student_profile(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.update_own_student_profile(text, text, text, text, text) to authenticated;

create or replace function private.update_participant_profile_impl(
  p_participant_id uuid,
  p_first_name text,
  p_second_name text,
  p_last_name text,
  p_second_last_name text,
  p_academic_year text,
  p_group_name text,
  p_is_active boolean
)
returns public.participants
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_is_owner boolean := private.has_any_role(array['owner']::public.app_role[]);
  v_first_name text := btrim(coalesce(p_first_name, ''));
  v_second_name text := nullif(btrim(coalesce(p_second_name, '')), '');
  v_last_name text := btrim(coalesce(p_last_name, ''));
  v_second_last_name text := nullif(btrim(coalesce(p_second_last_name, '')), '');
  v_academic_year text := nullif(btrim(coalesce(p_academic_year, '')), '');
  v_group text := private.normalize_student_group(p_group_name);
  v_participant public.participants%rowtype;
begin
  if v_user_id is null
     or not private.has_any_role(array['owner','coowner','admin']::public.app_role[]) then
    raise exception 'Insufficient permissions to edit participant profiles.';
  end if;

  if p_participant_id is null then
    raise exception 'Participant ID is required.';
  end if;

  if p_is_active is not null and not v_is_owner then
    raise exception 'Only Owner can change participant activation status.';
  end if;

  if v_first_name = '' or v_last_name = '' then
    raise exception 'First name and first surname are required.';
  end if;

  if char_length(v_first_name) > 70
     or char_length(coalesce(v_second_name, '')) > 70
     or char_length(v_last_name) > 70
     or char_length(coalesce(v_second_last_name, '')) > 70 then
    raise exception 'Each name field must contain at most 70 characters.';
  end if;

  if v_academic_year is not null then
    v_academic_year := regexp_replace(v_academic_year, '[[:space:]]+', '', 'g');
    if v_academic_year = '12º' then
      v_academic_year := '12°';
    end if;
    if v_academic_year !~ '^[0-9]{1,2}[°º]?$' then
      raise exception 'Academic year must use the established numeric school-year format.';
    end if;
  else
    raise exception 'Academic year is required for administrative profile correction.';
  end if;

  if v_group is null then
    raise exception 'Select a valid institutional group from A to Y, including Ñ.';
  end if;

  select * into v_participant
  from public.participants
  where id = p_participant_id
  for update;

  if v_participant.id is null then
    raise exception 'Participant record not found.';
  end if;

  update public.participants
  set first_name = v_first_name,
      second_name = v_second_name,
      last_name = v_last_name,
      second_last_name = v_second_last_name,
      academic_year = v_academic_year,
      group_name = v_group,
      is_active = coalesce(p_is_active, is_active)
  where id = p_participant_id
  returning * into v_participant;

  return v_participant;
end;
$function$;

revoke all on function private.update_participant_profile_impl(uuid, text, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function private.update_participant_profile_impl(uuid, text, text, text, text, text, text, boolean) to authenticated;

create or replace function public.update_participant_profile(
  p_participant_id uuid,
  p_first_name text,
  p_second_name text,
  p_last_name text,
  p_second_last_name text,
  p_academic_year text,
  p_group_name text,
  p_is_active boolean default null
)
returns public.participants
language sql
security invoker
set search_path = ''
as $function$
  select private.update_participant_profile_impl(
    p_participant_id, p_first_name, p_second_name, p_last_name,
    p_second_last_name, p_academic_year, p_group_name, p_is_active
  );
$function$;

revoke all on function public.update_participant_profile(uuid, text, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.update_participant_profile(uuid, text, text, text, text, text, text, boolean) to authenticated;

create or replace function private.create_proposal_with_option_impl(
  p_title text,
  p_description text,
  p_category text,
  p_image_url text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_option_label text
)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_proposal public.voting_proposals%rowtype;
  v_title text := btrim(coalesce(p_title, ''));
  v_category text := lower(btrim(coalesce(p_category, '')));
  v_option_label text := btrim(coalesce(p_option_label, ''));
begin
  if v_user_id is null
     or not private.has_any_role(array['owner','coowner','admin']::public.app_role[]) then
    raise exception 'Insufficient permissions to create proposals.';
  end if;

  if v_title = '' or char_length(v_title) > 140 then
    raise exception 'Proposal title must contain between 1 and 140 characters.';
  end if;

  if char_length(coalesce(p_description, '')) > 1200 then
    raise exception 'Proposal description must contain at most 1200 characters.';
  end if;

  if v_category not in ('prenda','nombre','libre') then
    raise exception 'Select a valid proposal category.';
  end if;

  if v_option_label = '' or char_length(v_option_label) > 140 then
    raise exception 'An initial voting option is required.';
  end if;

  if p_starts_at is not null and p_ends_at is not null and p_ends_at <= p_starts_at then
    raise exception 'Proposal closing date must be later than its opening date.';
  end if;

  if p_image_url is not null and position(
    '/storage/v1/object/public/proposal-images/proposals/' || v_user_id::text || '/'
    in p_image_url
  ) = 0 then
    raise exception 'Proposal image must be stored in the authenticated staff member folder.';
  end if;

  insert into public.voting_proposals (
    title, description, category, image_url, status,
    starts_at, ends_at, results_published, created_by
  )
  values (
    v_title, nullif(btrim(coalesce(p_description, '')), ''), v_category,
    p_image_url, 'draft', p_starts_at, p_ends_at, false, v_user_id
  )
  returning * into v_proposal;

  insert into public.voting_options (
    proposal_id, label, description, sort_order, created_by
  )
  values (
    v_proposal.id, v_option_label, '', 0, v_user_id
  );

  return v_proposal;
end;
$function$;

revoke all on function private.create_proposal_with_option_impl(text, text, text, text, timestamptz, timestamptz, text) from public, anon, authenticated;
grant execute on function private.create_proposal_with_option_impl(text, text, text, text, timestamptz, timestamptz, text) to authenticated;

create or replace function public.create_proposal_with_option(
  p_title text,
  p_description text,
  p_category text,
  p_image_url text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_option_label text
)
returns public.voting_proposals
language sql
security invoker
set search_path = ''
as $function$
  select private.create_proposal_with_option_impl(
    p_title, p_description, p_category, p_image_url,
    p_starts_at, p_ends_at, p_option_label
  );
$function$;

revoke all on function public.create_proposal_with_option(text, text, text, text, timestamptz, timestamptz, text) from public, anon, authenticated;
grant execute on function public.create_proposal_with_option(text, text, text, text, timestamptz, timestamptz, text) to authenticated;

create or replace function private.update_proposal_draft_impl(
  p_proposal_id uuid,
  p_title text,
  p_description text,
  p_category text,
  p_image_url text,
  p_starts_at timestamptz,
  p_ends_at timestamptz
)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_proposal public.voting_proposals%rowtype;
  v_title text := btrim(coalesce(p_title, ''));
  v_category text := lower(btrim(coalesce(p_category, '')));
begin
  if v_user_id is null
     or not private.has_any_role(array['owner','coowner','admin']::public.app_role[]) then
    raise exception 'Insufficient permissions to edit proposals.';
  end if;

  select * into v_proposal
  from public.voting_proposals
  where id = p_proposal_id
  for update;

  if v_proposal.id is null then
    raise exception 'Proposal not found.';
  end if;

  if not private.has_any_role(array['owner']::public.app_role[])
     and v_proposal.created_by <> v_user_id then
    raise exception 'You can only edit proposals you created.';
  end if;

  if v_proposal.status not in ('draft','changes_requested') then
    raise exception 'Only a draft or a proposal returned for changes can be edited.';
  end if;

  if v_title = '' or char_length(v_title) > 140
     or char_length(coalesce(p_description, '')) > 1200 then
    raise exception 'Proposal title or description has an invalid length.';
  end if;

  if v_category not in ('prenda','nombre','libre') then
    raise exception 'Select a valid proposal category.';
  end if;

  if p_starts_at is not null and p_ends_at is not null and p_ends_at <= p_starts_at then
    raise exception 'Proposal closing date must be later than its opening date.';
  end if;

  if p_image_url is not null and p_image_url is distinct from v_proposal.image_url
     and position(
       '/storage/v1/object/public/proposal-images/proposals/' || v_user_id::text || '/'
       in p_image_url
     ) = 0 then
    raise exception 'A new proposal image must be uploaded to the authenticated editor folder.';
  end if;

  update public.voting_proposals
  set title = v_title,
      description = nullif(btrim(coalesce(p_description, '')), ''),
      category = v_category,
      image_url = p_image_url,
      starts_at = p_starts_at,
      ends_at = p_ends_at,
      updated_at = now()
  where id = p_proposal_id
  returning * into v_proposal;

  return v_proposal;
end;
$function$;

revoke all on function private.update_proposal_draft_impl(uuid, text, text, text, text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function private.update_proposal_draft_impl(uuid, text, text, text, text, timestamptz, timestamptz) to authenticated;

create or replace function public.update_proposal_draft(
  p_proposal_id uuid,
  p_title text,
  p_description text,
  p_category text,
  p_image_url text,
  p_starts_at timestamptz,
  p_ends_at timestamptz
)
returns public.voting_proposals
language sql
security invoker
set search_path = ''
as $function$
  select private.update_proposal_draft_impl(
    p_proposal_id, p_title, p_description, p_category,
    p_image_url, p_starts_at, p_ends_at
  );
$function$;

revoke all on function public.update_proposal_draft(uuid, text, text, text, text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.update_proposal_draft(uuid, text, text, text, text, timestamptz, timestamptz) to authenticated;

create or replace function private.submit_proposal_for_review_impl(p_proposal_id uuid)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_proposal public.voting_proposals%rowtype;
begin
  if v_user_id is null
     or not private.has_any_role(array['owner','coowner','admin']::public.app_role[]) then
    raise exception 'Insufficient permissions to submit proposals for review.';
  end if;

  select * into v_proposal
  from public.voting_proposals
  where id = p_proposal_id
  for update;

  if v_proposal.id is null then
    raise exception 'Proposal not found.';
  end if;

  if not private.has_any_role(array['owner']::public.app_role[])
     and v_proposal.created_by <> v_user_id then
    raise exception 'You can only submit proposals you created.';
  end if;

  if v_proposal.status not in ('draft','changes_requested') then
    raise exception 'Only a draft or returned proposal can be submitted for review.';
  end if;

  if not exists (
    select 1 from public.voting_options where proposal_id = p_proposal_id
  ) then
    raise exception 'The proposal needs at least one voting option.';
  end if;

  update public.voting_proposals
  set status = 'pending_review',
      submitted_at = now(),
      reviewed_at = null,
      reviewed_by = null,
      review_note = null,
      updated_at = now()
  where id = p_proposal_id
  returning * into v_proposal;

  return v_proposal;
end;
$function$;

revoke all on function private.submit_proposal_for_review_impl(uuid) from public, anon, authenticated;
grant execute on function private.submit_proposal_for_review_impl(uuid) to authenticated;

create or replace function public.submit_proposal_for_review(p_proposal_id uuid)
returns public.voting_proposals
language sql
security invoker
set search_path = ''
as $function$
  select private.submit_proposal_for_review_impl(p_proposal_id);
$function$;

revoke all on function public.submit_proposal_for_review(uuid) from public, anon, authenticated;
grant execute on function public.submit_proposal_for_review(uuid) to authenticated;

create or replace function private.review_proposal_impl(
  p_proposal_id uuid,
  p_decision text,
  p_note text
)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proposal public.voting_proposals%rowtype;
  v_decision text := lower(btrim(coalesce(p_decision, '')));
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null
     or not private.has_any_role(array['owner']::public.app_role[]) then
    raise exception 'Only Owner can review proposals.';
  end if;

  if v_decision not in ('approved','rejected','changes_requested') then
    raise exception 'Invalid proposal review decision.';
  end if;

  if v_decision in ('rejected','changes_requested') and v_note is null then
    raise exception 'A reason is required when rejecting or returning a proposal.';
  end if;

  if char_length(coalesce(v_note, '')) > 1000 then
    raise exception 'The review note must contain at most 1000 characters.';
  end if;

  select * into v_proposal
  from public.voting_proposals
  where id = p_proposal_id and status = 'pending_review'
  for update;

  if v_proposal.id is null then
    raise exception 'Proposal is not awaiting review.';
  end if;

  update public.voting_proposals
  set status = v_decision,
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      review_note = case when v_decision in ('rejected','changes_requested') then v_note else null end,
       updated_at = now()
  where id = p_proposal_id
  returning * into v_proposal;

  return v_proposal;
end;
$function$;

revoke all on function private.review_proposal_impl(uuid, text, text) from public, anon, authenticated;
grant execute on function private.review_proposal_impl(uuid, text, text) to authenticated;

create or replace function public.review_proposal(
  p_proposal_id uuid,
  p_decision text,
  p_note text default null
)
returns public.voting_proposals
language sql
security invoker
set search_path = ''
as $function$
  select private.review_proposal_impl(p_proposal_id, p_decision, p_note);
$function$;

revoke all on function public.review_proposal(uuid, text, text) from public, anon, authenticated;
grant execute on function public.review_proposal(uuid, text, text) to authenticated;

create or replace function private.set_proposal_status_impl(
  p_proposal_id uuid,
  p_status text
)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proposal public.voting_proposals%rowtype;
  v_status text := lower(btrim(coalesce(p_status, '')));
begin
  if auth.uid() is null
     or not private.has_any_role(array['owner']::public.app_role[]) then
    raise exception 'Only Owner can open or close proposal voting.';
  end if;

  if v_status not in ('open','closed') then
    raise exception 'Only open and closed transitions are supported here.';
  end if;

  select * into v_proposal
  from public.voting_proposals
  where id = p_proposal_id
  for update;

  if v_proposal.id is null then
    raise exception 'Proposal not found.';
  end if;

  if v_status = 'closed' then
    if v_proposal.status <> 'open' then
      raise exception 'Only an open vote can be closed.';
    end if;
  else
    if v_proposal.status not in ('approved','closed') or v_proposal.reviewed_by is null then
      raise exception 'Only a proposal approved by Owner can be opened.';
    end if;
    if v_proposal.starts_at is not null and v_proposal.starts_at > now() then
      raise exception 'The scheduled opening time has not arrived.';
    end if;
    if v_proposal.ends_at is not null and v_proposal.ends_at <= now() then
      raise exception 'The scheduled closing time has passed.';
    end if;
    if not exists (
      select 1 from public.voting_options where proposal_id = p_proposal_id
    ) then
      raise exception 'The proposal needs at least one voting option.';
    end if;
  end if;

  update public.voting_proposals
  set status = v_status,
      results_published = case when v_status = 'open' then false else results_published end,
      updated_at = now()
  where id = p_proposal_id
  returning * into v_proposal;

  return v_proposal;
end;
$function$;

revoke all on function private.set_proposal_status_impl(uuid, text) from public, anon, authenticated;
grant execute on function private.set_proposal_status_impl(uuid, text) to authenticated;

create or replace function public.set_proposal_status(p_proposal_id uuid, p_status text)
returns public.voting_proposals
language sql
security invoker
set search_path = ''
as $function$
  select private.set_proposal_status_impl(p_proposal_id, p_status);
$function$;

revoke all on function public.set_proposal_status(uuid, text) from public, anon, authenticated;
grant execute on function public.set_proposal_status(uuid, text) to authenticated;

comment on column public.participants.academic_year is
  'Institutional academic year. NULL preserves legacy rows until reviewed or corrected.';

comment on column public.voting_proposals.review_note is
  'Private Owner review feedback visible only to the Owner and proposal author; public states must keep it null.';
create index if not exists voting_proposals_reviewed_by_idx
  on public.voting_proposals(reviewed_by);


create or replace function private.guard_single_institutional_admin_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.role = 'admin' and new.claimed_at is null then
    if exists (
      select 1 from public.user_roles where role = 'admin'
    ) then
      raise exception 'The institutional Admin position is already assigned.';
    end if;

    if exists (
      select 1 from public.admin_invites
      where role = 'admin'
        and claimed_at is null
        and id is distinct from new.id
    ) then
      raise exception 'Only one pending institutional Admin invitation is allowed.';
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function private.guard_single_institutional_admin_invite() from public, anon, authenticated;

drop trigger if exists guard_single_institutional_admin_invite on public.admin_invites;
create trigger guard_single_institutional_admin_invite
before insert or update of role, email, claimed_by on public.admin_invites
for each row execute function private.guard_single_institutional_admin_invite();


commit;
