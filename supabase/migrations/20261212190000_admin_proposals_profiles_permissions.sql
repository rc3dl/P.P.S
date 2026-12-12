-- P.P.S. · Proposal workflow, participant profiles and role boundaries
-- Prepared for review only. Do NOT apply to the production database from this branch.
-- Prerequisites: the original P.P.S. schema must contain the tables/columns used below.
-- This migration is intentionally fail-closed when its schema preconditions are not met.

begin;

do $preflight$
begin
  if to_regclass('public.participants') is null
     or to_regclass('public.user_roles') is null
     or to_regclass('public.admin_invites') is null
     or to_regclass('public.voting_proposals') is null
     or to_regclass('public.voting_options') is null
     or to_regclass('public.votes') is null
     or to_regclass('public.admin_audit_log') is null
     or to_regclass('storage.objects') is null
     or to_regclass('storage.buckets') is null then
    raise exception 'P.P.S. permission migration preflight failed: one or more required tables are missing.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'participants'
      and column_name in ('id','user_id','first_name','second_name','last_name','second_last_name','email','group_name','is_active')
    group by table_name having count(*) = 9
  ) then
    raise exception 'P.P.S. permission migration preflight failed: participants columns do not match the supported model.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'user_roles'
      and column_name in ('user_id','role')
    group by table_name having count(*) = 2
  ) then
    raise exception 'P.P.S. permission migration preflight failed: user_roles columns do not match the supported role model.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'admin_invites'
      and column_name in ('id','email','role','created_by','created_at','claimed_by','claimed_at')
    group by table_name having count(*) = 7
  ) then
    raise exception 'P.P.S. permission migration preflight failed: admin_invites claim columns do not match the supported invitation model.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'votes'
      and column_name in ('id','proposal_id')
    group by table_name having count(*) = 2
  ) then
    raise exception 'P.P.S. permission migration preflight failed: votes does not expose the proposal reference required for safe deletion checks.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'storage' and table_name = 'objects'
      and column_name in ('bucket_id','name','metadata')
    group by table_name having count(*) = 3
  ) then
    raise exception 'P.P.S. permission migration preflight failed: Storage object metadata/path columns do not match the supported model.';
  end if;

  if exists (
    select 1 from public.user_roles
    where user_id is null or role is null
       or role::text not in ('owner','coowner','admin','student')
  ) then
    raise exception 'P.P.S. migration blocked: user_roles contains an unknown role. Review the existing role assignments manually.';
  end if;

  if exists (
    select 1 from public.admin_invites
    where email is null or role is null
       or role::text not in ('admin','coowner')
  ) then
    raise exception 'P.P.S. migration blocked: admin_invites contains an unsupported or Owner invitation. Review those rows manually.';
  end if;


  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'voting_proposals'
      and column_name in ('id','title','description','category','image_url','status','starts_at','ends_at','results_published','created_by')
    group by table_name having count(*) = 10
  ) then
    raise exception 'P.P.S. permission migration preflight failed: voting_proposals columns do not match the supported model.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'voting_options'
      and column_name in ('id','proposal_id','label','description','sort_order','created_by')
    group by table_name having count(*) = 6
  ) then
    raise exception 'P.P.S. permission migration preflight failed: voting_options columns do not match the supported single-proposal ballot model.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'admin_audit_log'
      and column_name in ('actor_id','action','table_name','record_id','record_data')
    group by table_name having count(*) = 5
  ) then
    raise exception 'P.P.S. permission migration preflight failed: admin_audit_log does not expose the required audit fields.';
  end if;
end;
$preflight$;

do $storage_preflight$
begin
  if not exists (
    select 1 from storage.buckets where id = 'proposal-images'
  ) then
    raise exception 'P.P.S. migration blocked: the existing proposal-images bucket is missing.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'storage'
      and table_name = 'objects'
      and column_name = 'metadata'
  ) then
    raise exception 'P.P.S. migration blocked: storage.objects.metadata is missing; review the active Storage schema before continuing.';
  end if;
end;
$storage_preflight$;

-- Extend the proposal image metadata without changing historical image URLs.
alter table public.voting_proposals
  add column if not exists image_path text;

-- Remove only simple status-only checks. A composite business constraint is retained.
do $status_checks$
declare
  v_constraint record;
  v_definition text;
begin
  for v_constraint in
    select c.conname, pg_get_constraintdef(c.oid) as definition
    from pg_constraint c
    where c.conrelid = 'public.voting_proposals'::regclass
      and c.contype = 'c'
  loop
    v_definition := lower(v_constraint.definition);
    if v_definition ~ '^check\s*\(\s*\(?status\s*(=|in|= any)'
       and position(' and ' in v_definition) = 0
       and position(' or ' in v_definition) = 0 then
      execute format('alter table public.voting_proposals drop constraint %I', v_constraint.conname);
    elsif position('status' in v_definition) > 0 then
      raise exception 'P.P.S. migration blocked: composite or unsupported proposal status check constraint % must be reviewed manually.', v_constraint.conname;
    end if;
  end loop;
end;
$status_checks$;


-- Normalize a possible legacy enum/domain status to text before adding the new state.
alter table public.voting_proposals alter column status drop default;
alter table public.voting_proposals
  alter column status type text using status::text;
alter table public.voting_proposals alter column status set default 'draft';

do $status_values$
begin
  if exists (
    select 1 from public.voting_proposals
    where status is null
       or status not in ('draft','open','closed','pending_review','rejected')
  ) then
    raise exception 'P.P.S. migration blocked: existing proposal statuses include NULL or an unsupported historical value. Review them before changing the lifecycle constraint.';
  end if;
end;
$status_values$;

alter table public.voting_proposals
  add constraint voting_proposals_lifecycle_status_check
  check (status = any (array['draft','pending_review','open','closed','rejected']::text[]));

-- Keep the one-proposal / one-technical-option ballot model. Refuse to silently
-- rewrite historical voting options if duplicates already exist.
do $single_option_preflight$
begin
  if exists (
    select 1
    from public.voting_options
    group by proposal_id
    having count(*) > 1
  ) then
    raise exception 'P.P.S. migration blocked: duplicate voting_options exist for a proposal. Review these rows before adding the single-option invariant.';
  end if;
end;
$single_option_preflight$;

create unique index if not exists voting_options_one_per_proposal_uidx
  on public.voting_options(proposal_id);

create schema if not exists private;

-- Trusted role lookup. The function never reads user-editable metadata.
create or replace function private.pps_has_role(p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
    and exists (
      select 1
      from public.user_roles r
      where r.user_id = (select auth.uid())
        and r.role::text = any(coalesce(p_roles, array[]::text[]))
    );
$function$;

revoke all on function private.pps_has_role(text[]) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.pps_has_role(text[]) to anon, authenticated;

-- Protect the official Owner identity: an authenticated actor cannot create or
-- promote another Owner, and the existing Owner cannot be demoted or relinked.
do $owner_preflight$
begin
  if (select count(*) from public.user_roles where role::text = 'owner') <> 1 then
    raise exception 'P.P.S. migration blocked: exactly one existing Owner role is required. Verify the official account manually; this migration will not assign or change Owner.';
  end if;
end;
$owner_preflight$;

create unique index if not exists user_roles_single_owner_uidx
  on public.user_roles ((role::text))
  where role::text = 'owner';

create or replace function private.pps_guard_owner_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op <> 'DELETE' then
    if new.role::text not in ('owner','coowner','admin','student') then
      raise exception 'Invalid platform role.';
    end if;
  end if;

  if tg_op = 'DELETE' then
    if old.role::text = 'owner' then
      raise exception 'The official Owner role cannot be deleted.';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.user_id is distinct from new.user_id then
    raise exception 'A role cannot be reassigned to another authentication account.';
  end if;

  if tg_op = 'UPDATE' and old.role::text = 'owner' and new.role::text <> 'owner' then
    raise exception 'The official Owner role cannot be demoted.';
  end if;

  if new.role::text = 'owner' then
    if tg_op = 'UPDATE' and old.role::text = 'owner' then
      return new;
    end if;
    if auth.uid() is not null then
      raise exception 'Owner cannot be assigned through an authenticated client.';
    end if;
    if exists (
      select 1 from public.user_roles r
      where r.role::text = 'owner'
        and r.user_id is distinct from new.user_id
    ) then
      raise exception 'The platform already has an official Owner.';
    end if;
  end if;

  return new;
end;
$function$;

drop trigger if exists pps_guard_owner_role_before_write on public.user_roles;
create trigger pps_guard_owner_role_before_write
before insert or update or delete on public.user_roles
for each row execute function private.pps_guard_owner_role();

-- Prevent Co-owner/Admin escalation through invitation rows. An invite may only
-- be issued by Owner or Co-owner; Co-owner may issue Admin invitations only.
create or replace function private.pps_guard_admin_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_email text;
begin
  if new.role::text = 'owner' then
    raise exception 'Owner invitations are not permitted.';
  end if;

  if tg_op = 'INSERT' then
    if not private.pps_has_role(array['owner','coowner']::text[]) then
      raise exception 'Only Owner or Co-owner may create administrative invitations.';
    end if;
    if private.pps_has_role(array['coowner']::text[]) and new.role::text <> 'admin' then
      raise exception 'Co-owner may invite Admin accounts only.';
    end if;
    new.created_by := auth.uid();
    return new;
  end if;

  -- Permit the existing claim_admin_invite flow to mark the signed-in user's
  -- matching invitation as claimed, but not to change the invited role.
  if old.claimed_at is null
     and new.claimed_at is not null
     and new.claimed_by = auth.uid()
     and new.role::text = old.role::text
     and new.email = old.email
     and new.created_by = old.created_by
     and (
       to_jsonb(new) - array['claimed_by','claimed_at']::text[]
     ) is not distinct from (
       to_jsonb(old) - array['claimed_by','claimed_at']::text[]
     ) then
    select lower(u.email) into v_email
    from auth.users u where u.id = auth.uid();

    if v_email is not null and lower(new.email) = v_email
       and new.role::text in ('admin','coowner') then
      return new;
    end if;
  end if;

  if not private.pps_has_role(array['owner']::text[]) then
    raise exception 'Only Owner may edit or revoke administrative invitations.';
  end if;

  if new.role::text not in ('admin','coowner') then
    raise exception 'Invalid administrative invitation role.';
  end if;
  return new;
end;
$function$;

drop trigger if exists pps_guard_admin_invite_before_write on public.admin_invites;
create trigger pps_guard_admin_invite_before_write
before insert or update on public.admin_invites
for each row execute function private.pps_guard_admin_invite();

-- Participant changes are restricted by role and field, not merely by UI.
create or replace function private.pps_guard_participant_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_old jsonb := to_jsonb(old);
  v_new jsonb := to_jsonb(new);
  v_group text;
  v_value text;
  v_verified_email text;
  v_self_link boolean := false;
begin
  if tg_op = 'INSERT' then
    if private.pps_has_role(array['student']::text[]) then
      select lower(btrim(u.email)) into v_verified_email
      from auth.users u
      where u.id = auth.uid()
        and u.email_confirmed_at is not null;

      if new.user_id is distinct from auth.uid()
         or v_verified_email is null
         or lower(btrim(coalesce(new.email, ''))) is distinct from v_verified_email then
        raise exception 'A student can only create a participant record linked to their own verified email.';
      end if;
    elsif private.pps_has_role(array['owner','coowner']::text[]) then
      if new.user_id is not null then
        raise exception 'Administrative participant creation cannot attach another authentication account.';
      end if;
    else
      raise exception 'Only Owner or Co-owner may create an unlinked participant.';
    end if;

    v_group := upper(btrim(coalesce(new.group_name, '')));
    if v_group not in ('A','B','C','D','E','F','G','H','I','J','K','L','M',
                       'N','Ñ','O','P','Q','R','S','T','U','V','W','X','Y') then
      raise exception 'Invalid participant group.';
    end if;
    new.group_name := v_group;
    if btrim(coalesce(new.first_name, '')) = ''
       or btrim(coalesce(new.last_name, '')) = '' then
      raise exception 'First name and first surname are required.';
    end if;
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Participant record identifiers are immutable.';
  end if;

  -- Preserve the existing registration RPC: a verified student may claim only
  -- an unlinked active roster row whose school email matches their Auth email.
  if new.user_id is distinct from old.user_id then
    if old.user_id is not null
       or new.user_id is distinct from auth.uid()
       or not private.pps_has_role(array['student']::text[])
       or not coalesce(old.is_active, false) then
      raise exception 'The authentication-to-participant link cannot be changed here.';
    end if;

    select lower(btrim(u.email)) into v_verified_email
    from auth.users u
    where u.id = auth.uid()
      and u.email_confirmed_at is not null;

    if v_verified_email is null
       or v_verified_email is distinct from lower(btrim(coalesce(old.email, ''))) then
      raise exception 'A student can only claim a roster row matching their own verified email.';
    end if;
    v_self_link := true;
  end if;

  if new.group_name is distinct from old.group_name then
    v_group := upper(btrim(coalesce(new.group_name, '')));
    if v_group not in ('A','B','C','D','E','F','G','H','I','J','K','L','M',
                       'N','Ñ','O','P','Q','R','S','T','U','V','W','X','Y') then
      raise exception 'Invalid participant group.';
    end if;
    new.group_name := v_group;
  end if;

  if new.first_name is distinct from old.first_name then
    new.first_name := regexp_replace(btrim(coalesce(new.first_name, '')), '\s+', ' ', 'g');
    if new.first_name = '' or char_length(new.first_name) > 70 then
      raise exception 'First name is required and must not exceed 70 characters.';
    end if;
  end if;
  if new.second_name is distinct from old.second_name then
    v_value := regexp_replace(btrim(coalesce(new.second_name, '')), '\s+', ' ', 'g');
    if char_length(v_value) > 70 then raise exception 'Second name must not exceed 70 characters.'; end if;
    new.second_name := v_value;
  end if;
  if new.last_name is distinct from old.last_name then
    new.last_name := regexp_replace(btrim(coalesce(new.last_name, '')), '\s+', ' ', 'g');
    if new.last_name = '' or char_length(new.last_name) > 70 then
      raise exception 'First surname is required and must not exceed 70 characters.';
    end if;
  end if;
  if new.second_last_name is distinct from old.second_last_name then
    v_value := regexp_replace(btrim(coalesce(new.second_last_name, '')), '\s+', ' ', 'g');
    if char_length(v_value) > 70 then raise exception 'Second surname must not exceed 70 characters.'; end if;
    new.second_last_name := v_value;
  end if;

  if v_self_link then
    if btrim(coalesce(old.first_name, '')) <> ''
       and new.first_name is distinct from old.first_name then
      raise exception 'A student cannot overwrite an existing first name while claiming a roster row.';
    end if;
    if btrim(coalesce(old.second_name, '')) <> ''
       and new.second_name is distinct from old.second_name then
      raise exception 'A student cannot overwrite an existing second name while claiming a roster row.';
    end if;
    if btrim(coalesce(old.last_name, '')) <> ''
       and new.last_name is distinct from old.last_name then
      raise exception 'A student cannot overwrite an existing first surname while claiming a roster row.';
    end if;
    if btrim(coalesce(old.second_last_name, '')) <> ''
       and new.second_last_name is distinct from old.second_last_name then
      raise exception 'A student cannot overwrite an existing second surname while claiming a roster row.';
    end if;

    if (to_jsonb(new) - array['user_id','first_name','second_name','last_name','second_last_name','updated_at']::text[])
       is distinct from
       (to_jsonb(old) - array['user_id','first_name','second_name','last_name','second_last_name','updated_at']::text[]) then
      raise exception 'Verified roster claiming may only link the account and fill empty name fields.';
    end if;
    return new;
  end if;

  if private.pps_has_role(array['owner']::text[]) then
    return new;
  end if;

  if private.pps_has_role(array['admin','coowner']::text[]) then
    if (to_jsonb(new) - array['group_name','updated_at']::text[])
       is distinct from
       (to_jsonb(old) - array['group_name','updated_at']::text[]) then
      raise exception 'Admin and Co-owner may update only the participant group.';
    end if;
    return new;
  end if;

  if private.pps_has_role(array['student']::text[])
     and old.user_id = auth.uid() then
    if (to_jsonb(new) - array['first_name','second_name','last_name','second_last_name','group_name','updated_at']::text[])
       is distinct from
       (to_jsonb(old) - array['first_name','second_name','last_name','second_last_name','group_name','updated_at']::text[]) then
      raise exception 'Students may update only their own names, surnames and group.';
    end if;
    return new;
  end if;

  raise exception 'Insufficient permissions to update this participant.';
end;
$function$;

drop trigger if exists pps_guard_participant_update_before_write on public.participants;
create trigger pps_guard_participant_update_before_write
before insert or update on public.participants
for each row execute function private.pps_guard_participant_update();

-- Audit field names, not entire participant rows or private vote comments.
create or replace function private.pps_audit_changed_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_old jsonb := to_jsonb(old);
  v_new jsonb := to_jsonb(new);
  v_fields jsonb := '[]'::jsonb;
  v_key text;
begin
  for v_key in
    select key
    from jsonb_each(v_new)
    where v_old -> key is distinct from value
      and key <> 'updated_at'
    order by key
  loop
    v_fields := v_fields || jsonb_build_array(v_key);
  end loop;

  if jsonb_array_length(v_fields) > 0 then
    insert into public.admin_audit_log
      (actor_id, action, table_name, record_id, record_data)
    values
      (auth.uid(), 'UPDATE', tg_table_name, new.id,
       jsonb_build_object('changed_fields', v_fields));
  end if;
  return new;
end;
$function$;

-- Avoid installing a duplicate logger if the baseline already audits this table.
do $audit_triggers$
begin
  if not exists (
    select 1 from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    where t.tgrelid = 'public.participants'::regclass
      and not t.tgisinternal
      and (p.proname ilike '%audit%'
        or pg_get_functiondef(t.tgfoid) ilike '%admin_audit_log%')
  ) then
    execute 'create trigger pps_audit_participant_updates after update on public.participants for each row execute function private.pps_audit_changed_fields()';
  end if;

  if not exists (
    select 1 from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    where t.tgrelid = 'public.voting_proposals'::regclass
      and not t.tgisinternal
      and (p.proname ilike '%audit%'
        or pg_get_functiondef(t.tgfoid) ilike '%admin_audit_log%')
  ) then
    execute 'create trigger pps_audit_proposal_updates after update on public.voting_proposals for each row execute function private.pps_audit_changed_fields()';
  end if;
end;
$audit_triggers$;

-- Protect proposal lifecycle transitions and immutable ownership fields.
create or replace function private.pps_guard_proposal_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_old jsonb := to_jsonb(old);
  v_new jsonb := to_jsonb(new);
  v_owner boolean := private.pps_has_role(array['owner']::text[]);
  v_staff_author boolean := private.pps_has_role(array['admin','coowner']::text[])
    and old.created_by = auth.uid();
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'Proposal authorship cannot be reassigned.';
  end if;

  -- Image metadata may be retained unchanged for legacy proposals. Any new
  -- reference must point to an uploaded proposal-images object path.
  if new.image_url is distinct from old.image_url
     or new.image_path is distinct from old.image_path then
    if new.image_path is null then
      if new.image_url is not null then
        raise exception 'A proposal image URL must reference a validated proposal image path.';
      end if;
    else
      if new.image_url is null
         or new.image_path !~ '^proposals/[0-9a-fA-F-]{36}/[^/]+
    raise exception 'Only Owner may publish or withdraw results.';
  end if;
  if new.results_published and new.status <> 'closed' then
    raise exception 'Results can only be published for a closed proposal.';
  end if;

  if new.status is distinct from old.status then
    if v_owner then
      if not (
        (old.status = 'draft' and new.status = 'open')
        or (old.status = 'pending_review' and new.status in ('open','draft','rejected'))
        or (old.status = 'rejected' and new.status = 'draft')
        or (old.status = 'open' and new.status = 'closed')
        or (old.status = 'closed' and new.status = 'open')
      ) then
        raise exception 'Invalid Owner proposal state transition: % -> %.', old.status, new.status;
      end if;
    elsif v_staff_author and old.status = 'draft' and new.status = 'pending_review' then
      if (v_new - array['status','updated_at']::text[])
         is distinct from
         (v_old - array['status','updated_at']::text[]) then
        raise exception 'Submitting for review cannot also alter proposal content.';
      end if;
      return new;
    else
      raise exception 'Only Owner may authorize proposal state transitions.';
    end if;
  end if;

  if v_owner then
    return new;
  end if;

  if not v_staff_author or old.status <> 'draft' or new.status <> 'draft' then
    raise exception 'Admin and Co-owner may edit only their own drafts.';
  end if;

  if (v_new - array['title','description','category','image_url','image_path','starts_at','ends_at','updated_at']::text[])
     is distinct from
     (v_old - array['title','description','category','image_url','image_path','starts_at','ends_at','updated_at']::text[]) then
    raise exception 'Only descriptive fields of an owned draft may be edited.';
  end if;

  return new;
end;
$function$;

drop trigger if exists pps_guard_proposal_update_before_write on public.voting_proposals;
create trigger pps_guard_proposal_update_before_write
before update on public.voting_proposals
for each row execute function private.pps_guard_proposal_update();

-- Atomically create a draft and its single technical option, optionally submitting
-- it for review. Storage upload happens first; the client removes that object if
-- this transaction fails.
create or replace function public.create_proposal_with_option(
  p_title text,
  p_description text,
  p_category text,
  p_image_url text,
  p_image_path text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_submit_for_review boolean default false
)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proposal public.voting_proposals%rowtype;
  v_title text := btrim(coalesce(p_title, ''));
begin
  if auth.uid() is null
     or not private.pps_has_role(array['owner','coowner','admin']::text[]) then
    raise exception 'Only authorized administrative roles may create proposals.';
  end if;

  if v_title = '' or char_length(v_title) > 140 then
    raise exception 'Proposal title is required and must not exceed 140 characters.';
  end if;
  if p_category is null or p_category not in ('prenda','nombre','libre') then
    raise exception 'Invalid proposal category.';
  end if;
  if p_description is not null and char_length(p_description) > 1200 then
    raise exception 'Proposal description is too long.';
  end if;
  if p_starts_at is not null and p_ends_at is not null and p_ends_at <= p_starts_at then
    raise exception 'Proposal closing time must be later than its opening time.';
  end if;

  if p_image_path is not null then
    if p_category <> 'prenda'
       or p_image_url is null
       or p_image_path !~ ('^proposals/' || auth.uid()::text || '/[^/]+$') then
      raise exception 'Proposal image path is not valid for this account.';
    end if;
  elsif p_image_url is not null then
    raise exception 'A proposal image URL requires a matching uploaded image path.';
  end if;

  if coalesce(p_submit_for_review, false)
     and not private.pps_has_role(array['admin','coowner']::text[]) then
    raise exception 'Only Admin or Co-owner may submit a proposal for Owner review.';
  end if;

  insert into public.voting_proposals
    (title, description, category, image_url, image_path, status,
     starts_at, ends_at, results_published, created_by)
  values
    (v_title, btrim(coalesce(p_description, '')), p_category, p_image_url, p_image_path,
     'draft', p_starts_at, p_ends_at, false, auth.uid())
  returning * into v_proposal;

  insert into public.voting_options
    (proposal_id, label, description, sort_order, created_by)
  values
    (v_proposal.id, 'Voto por esta propuesta', '', 0, auth.uid());

  if coalesce(p_submit_for_review, false) then
    update public.voting_proposals
    set status = 'pending_review'
    where id = v_proposal.id
    returning * into v_proposal;
  end if;

  insert into public.admin_audit_log
    (actor_id, action, table_name, record_id, record_data)
  values
    (auth.uid(), 'INSERT', 'voting_proposals', v_proposal.id,
     jsonb_build_object('changed_fields', jsonb_build_array(
       'title','description','category','image_url','status'
     )));

  return v_proposal;
end;
$function$;

-- Participants: staff can inspect the roster; students can inspect only their own
-- linked row. Restrictive policies cap all older permissive policies.
alter table public.participants enable row level security;

drop policy if exists pps_participants_select_allowed on public.participants;
create policy pps_participants_select_allowed
on public.participants as permissive for select to authenticated
using (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
);
drop policy if exists pps_participants_select_ceiling on public.participants;
create policy pps_participants_select_ceiling
on public.participants as restrictive for select to authenticated
using (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
);

drop policy if exists pps_participants_update_allowed on public.participants;
create policy pps_participants_update_allowed
on public.participants as permissive for update to authenticated
using (
  private.pps_has_role(array['owner','admin','coowner']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
)
with check (
  private.pps_has_role(array['owner','admin','coowner']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
);
drop policy if exists pps_participants_update_ceiling on public.participants;
create policy pps_participants_update_ceiling
on public.participants as restrictive for update to authenticated
using (
  private.pps_has_role(array['owner','admin','coowner']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
)
with check (
  private.pps_has_role(array['owner','admin','coowner']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
);

drop policy if exists pps_participants_insert_allowed on public.participants;
create policy pps_participants_insert_allowed
on public.participants as permissive for insert to authenticated
with check (private.pps_has_role(array['owner','coowner']::text[]));
drop policy if exists pps_participants_insert_ceiling on public.participants;
create policy pps_participants_insert_ceiling
on public.participants as restrictive for insert to authenticated
with check (private.pps_has_role(array['owner','coowner']::text[]));

drop policy if exists pps_participants_delete_allowed on public.participants;
create policy pps_participants_delete_allowed
on public.participants as permissive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_participants_delete_ceiling on public.participants;
create policy pps_participants_delete_ceiling
on public.participants as restrictive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));

-- user_roles: a user can read their own role; only Owner can inspect/manage others.
alter table public.user_roles enable row level security;

drop policy if exists pps_user_roles_select_allowed on public.user_roles;
create policy pps_user_roles_select_allowed
on public.user_roles as permissive for select to authenticated
using (user_id = auth.uid() or private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_user_roles_select_ceiling on public.user_roles;
create policy pps_user_roles_select_ceiling
on public.user_roles as restrictive for select to authenticated
using (user_id = auth.uid() or private.pps_has_role(array['owner']::text[]));

drop policy if exists pps_user_roles_insert_allowed on public.user_roles;
create policy pps_user_roles_insert_allowed
on public.user_roles as permissive for insert to authenticated
with check (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_user_roles_insert_ceiling on public.user_roles;
create policy pps_user_roles_insert_ceiling
on public.user_roles as restrictive for insert to authenticated
with check (private.pps_has_role(array['owner']::text[]));

drop policy if exists pps_user_roles_update_allowed on public.user_roles;
create policy pps_user_roles_update_allowed
on public.user_roles as permissive for update to authenticated
using (private.pps_has_role(array['owner']::text[]))
with check (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_user_roles_update_ceiling on public.user_roles;
create policy pps_user_roles_update_ceiling
on public.user_roles as restrictive for update to authenticated
using (private.pps_has_role(array['owner']::text[]))
with check (private.pps_has_role(array['owner']::text[]));

drop policy if exists pps_user_roles_delete_allowed on public.user_roles;
create policy pps_user_roles_delete_allowed
on public.user_roles as permissive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_user_roles_delete_ceiling on public.user_roles;
create policy pps_user_roles_delete_ceiling
on public.user_roles as restrictive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));

-- Administrative invitations: only Owner/Co-owner see the team. Admin is not a
-- principal for role invitations, and Co-owner cannot invite another Co-owner.
alter table public.admin_invites enable row level security;

drop policy if exists pps_admin_invites_select_allowed on public.admin_invites;
create policy pps_admin_invites_select_allowed
on public.admin_invites as permissive for select to authenticated
using (private.pps_has_role(array['owner','coowner']::text[]));
drop policy if exists pps_admin_invites_select_claimant on public.admin_invites;
create policy pps_admin_invites_select_claimant
on public.admin_invites as permissive for select to authenticated
using (
  claimed_at is null
  and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
);
drop policy if exists pps_admin_invites_select_ceiling on public.admin_invites;
create policy pps_admin_invites_select_ceiling
on public.admin_invites as restrictive for select to authenticated
using (
  private.pps_has_role(array['owner','coowner']::text[])
  or (
    claimed_at is null
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
);

drop policy if exists pps_admin_invites_insert_allowed on public.admin_invites;
create policy pps_admin_invites_insert_allowed
on public.admin_invites as permissive for insert to authenticated
with check (private.pps_has_role(array['owner','coowner']::text[]));
drop policy if exists pps_admin_invites_insert_ceiling on public.admin_invites;
create policy pps_admin_invites_insert_ceiling
on public.admin_invites as restrictive for insert to authenticated
with check (private.pps_has_role(array['owner','coowner']::text[]));

drop policy if exists pps_admin_invites_update_allowed on public.admin_invites;
create policy pps_admin_invites_update_allowed
on public.admin_invites as permissive for update to authenticated
using (
  private.pps_has_role(array['owner']::text[])
  or (
    claimed_at is null
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
)
with check (
  private.pps_has_role(array['owner']::text[])
  or (
    claimed_at is not null
    and claimed_by = auth.uid()
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and role::text in ('admin','coowner')
  )
);
drop policy if exists pps_admin_invites_update_ceiling on public.admin_invites;
create policy pps_admin_invites_update_ceiling
on public.admin_invites as restrictive for update to authenticated
using (
  private.pps_has_role(array['owner']::text[])
  or (
    claimed_at is null
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
)
with check (
  private.pps_has_role(array['owner']::text[])
  or (
    claimed_at is not null
    and claimed_by = auth.uid()
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and role::text in ('admin','coowner')
  )
);

drop policy if exists pps_admin_invites_delete_allowed on public.admin_invites;
create policy pps_admin_invites_delete_allowed
on public.admin_invites as permissive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_admin_invites_delete_ceiling on public.admin_invites;
create policy pps_admin_invites_delete_ceiling
on public.admin_invites as restrictive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));

-- Proposal visibility: the public sees only open proposals. Staff may inspect
-- all lifecycle states; the restrictive ceiling also clamps older broad policies.
alter table public.voting_proposals enable row level security;

drop policy if exists pps_proposals_read_allowed on public.voting_proposals;
create policy pps_proposals_read_allowed
on public.voting_proposals as permissive for select to anon, authenticated
using (status = 'open' or results_published = true);
drop policy if exists pps_proposals_staff_read_allowed on public.voting_proposals;
create policy pps_proposals_staff_read_allowed
on public.voting_proposals as permissive for select to authenticated
using (private.pps_has_role(array['owner','coowner','admin']::text[]));
drop policy if exists pps_proposals_read_ceiling_anon on public.voting_proposals;
create policy pps_proposals_read_ceiling_anon
on public.voting_proposals as restrictive for select to anon
using (status = 'open' or results_published = true);
drop policy if exists pps_proposals_read_ceiling_authenticated on public.voting_proposals;
create policy pps_proposals_read_ceiling_authenticated
on public.voting_proposals as restrictive for select to authenticated
using (status = 'open' or results_published = true or private.pps_has_role(array['owner','coowner','admin']::text[]));

drop policy if exists pps_proposals_insert_allowed on public.voting_proposals;
create policy pps_proposals_insert_allowed
on public.voting_proposals as permissive for insert to authenticated
with check (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  and status = 'draft'
  and created_by = auth.uid()
  and coalesce(results_published, false) = false
);
drop policy if exists pps_proposals_insert_ceiling on public.voting_proposals;
create policy pps_proposals_insert_ceiling
on public.voting_proposals as restrictive for insert to authenticated
with check (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  and status = 'draft'
  and created_by = auth.uid()
  and coalesce(results_published, false) = false
);

-- Direct inserts could bypass atomic option creation. Client writes must use the
-- SECURITY DEFINER transaction above, which creates one and only one ballot option.
drop policy if exists pps_proposals_atomic_insert_only on public.voting_proposals;
create policy pps_proposals_atomic_insert_only
on public.voting_proposals as restrictive for insert to authenticated
with check (false);

drop policy if exists pps_proposals_update_allowed on public.voting_proposals;
create policy pps_proposals_update_allowed
on public.voting_proposals as permissive for update to authenticated
using (
  private.pps_has_role(array['owner']::text[])
  or (
    private.pps_has_role(array['coowner','admin']::text[])
    and created_by = auth.uid()
    and status = 'draft'
  )
)
with check (
  private.pps_has_role(array['owner']::text[])
  or (
    private.pps_has_role(array['coowner','admin']::text[])
    and created_by = auth.uid()
    and status in ('draft','pending_review')
  )
);
drop policy if exists pps_proposals_update_ceiling on public.voting_proposals;
create policy pps_proposals_update_ceiling
on public.voting_proposals as restrictive for update to authenticated
using (
  private.pps_has_role(array['owner']::text[])
  or (
    private.pps_has_role(array['coowner','admin']::text[])
    and created_by = auth.uid()
    and status = 'draft'
  )
)
with check (
  private.pps_has_role(array['owner']::text[])
  or (
    private.pps_has_role(array['coowner','admin']::text[])
    and created_by = auth.uid()
    and status in ('draft','pending_review')
  )
);

drop policy if exists pps_proposals_delete_allowed on public.voting_proposals;
create policy pps_proposals_delete_allowed
on public.voting_proposals as permissive for delete to authenticated
using (
  (
    (private.pps_has_role(array['owner']::text[]) and status in ('draft','rejected'))
    or
    (private.pps_has_role(array['admin','coowner']::text[]) and created_by = auth.uid() and status = 'draft')
  )
  and not exists (select 1 from public.votes v where v.proposal_id = id)
);
drop policy if exists pps_proposals_delete_ceiling on public.voting_proposals;
create policy pps_proposals_delete_ceiling
on public.voting_proposals as restrictive for delete to authenticated
using (
  (
    (private.pps_has_role(array['owner']::text[]) and status in ('draft','rejected'))
    or
    (private.pps_has_role(array['admin','coowner']::text[]) and created_by = auth.uid() and status = 'draft')
  )
  and not exists (select 1 from public.votes v where v.proposal_id = id)
);

-- Options are visible only when their proposal is open, or to staff. The unique
-- index above prevents accidental duplicate technical ballot options.
alter table public.voting_options enable row level security;

drop policy if exists pps_options_read_allowed on public.voting_options;
create policy pps_options_read_allowed
on public.voting_options as permissive for select to anon, authenticated
using (
  exists (
    select 1 from public.voting_proposals p
    where p.id = proposal_id
      and (p.status = 'open' or p.results_published = true
        or private.pps_has_role(array['owner','coowner','admin']::text[]))
  )
);
drop policy if exists pps_options_read_ceiling on public.voting_options;
create policy pps_options_read_ceiling
on public.voting_options as restrictive for select to anon, authenticated
using (
  exists (
    select 1 from public.voting_proposals p
    where p.id = proposal_id
      and (p.status = 'open' or p.results_published = true
        or private.pps_has_role(array['owner','coowner','admin']::text[]))
  )
);

drop policy if exists pps_options_insert_allowed on public.voting_options;
create policy pps_options_insert_allowed
on public.voting_options as permissive for insert to authenticated
with check (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  and created_by = auth.uid()
  and exists (
    select 1 from public.voting_proposals p
    where p.id = proposal_id
      and p.status = 'draft'
      and (p.created_by = auth.uid() or private.pps_has_role(array['owner']::text[]))
  )
);
drop policy if exists pps_options_insert_ceiling on public.voting_options;
create policy pps_options_insert_ceiling
on public.voting_options as restrictive for insert to authenticated
with check (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  and created_by = auth.uid()
  and exists (
    select 1 from public.voting_proposals p
    where p.id = proposal_id
      and p.status = 'draft'
      and (p.created_by = auth.uid() or private.pps_has_role(array['owner']::text[]))
  )
);

drop policy if exists pps_options_atomic_insert_only on public.voting_options;
create policy pps_options_atomic_insert_only
on public.voting_options as restrictive for insert to authenticated
with check (false);

-- Ballot options are immutable once created. The atomic proposal RPC is the
-- only client-facing creation path; cascade deletes follow parent proposal deletion.
drop policy if exists pps_options_update_ceiling on public.voting_options;
create policy pps_options_update_ceiling
on public.voting_options as restrictive for update to authenticated
using (false) with check (false);
drop policy if exists pps_options_delete_ceiling on public.voting_options;
create policy pps_options_delete_ceiling
on public.voting_options as restrictive for delete to authenticated
using (false);

-- Dedicated lifecycle RPCs. SECURITY DEFINER is isolated to the private schema,
-- uses a fixed search_path and checks auth.uid()/database roles explicitly.
create or replace function public.submit_proposal_for_review(p_proposal_id uuid)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proposal public.voting_proposals%rowtype;
begin
  if auth.uid() is null
     or not private.pps_has_role(array['admin','coowner']::text[]) then
    raise exception 'Only Admin or Co-owner may submit a proposal for review.';
  end if;

  select * into v_proposal
  from public.voting_proposals
  where id = p_proposal_id
    and created_by = auth.uid()
    and status = 'draft'
  for update;

  if v_proposal.id is null then
    raise exception 'Owned draft not found or no longer editable.';
  end if;

  update public.voting_proposals
  set status = 'pending_review'
  where id = p_proposal_id
  returning * into v_proposal;

  return v_proposal;
end;
$function$;

create or replace function public.review_proposal(p_proposal_id uuid, p_decision text)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proposal public.voting_proposals%rowtype;
  v_option_count bigint;
begin
  if auth.uid() is null
     or not private.pps_has_role(array['owner']::text[]) then
    raise exception 'Only Owner may review proposals.';
  end if;

  if p_decision is null or p_decision not in ('open','draft','rejected') then
    raise exception 'Invalid proposal review decision.';
  end if;

  select * into v_proposal
  from public.voting_proposals
  where id = p_proposal_id and status = 'pending_review'
  for update;

  if v_proposal.id is null then
    raise exception 'Proposal is not waiting for Owner review.';
  end if;

  if p_decision = 'open' then
    select count(*) into v_option_count
    from public.voting_options where proposal_id = p_proposal_id;
    if v_option_count <> 1 then
      raise exception 'Proposal must have exactly one technical voting option.';
    end if;
    if v_proposal.ends_at is not null and v_proposal.ends_at <= now() then
      raise exception 'Proposal closing time has already passed.';
    end if;
  end if;

  update public.voting_proposals
  set status = p_decision,
      results_published = case when p_decision = 'open' then false else results_published end
  where id = p_proposal_id
  returning * into v_proposal;

  return v_proposal;
end;
$function$;

create or replace function public.set_proposal_status(p_proposal_id uuid, p_status text)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proposal public.voting_proposals%rowtype;
  v_option_count bigint;
begin
  if auth.uid() is null
     or not private.pps_has_role(array['owner']::text[]) then
    raise exception 'Only Owner may open, close or reopen voting.';
  end if;

  if p_status not in ('open','closed') then
    raise exception 'Invalid proposal status operation.';
  end if;

  select * into v_proposal
  from public.voting_proposals
  where id = p_proposal_id
  for update;

  if v_proposal.id is null then
    raise exception 'Proposal not found.';
  end if;

  if p_status = 'closed' and v_proposal.status <> 'open' then
    raise exception 'Only an open proposal can be closed.';
  end if;

  if p_status = 'open' then
    if v_proposal.status not in ('draft','closed') then
      raise exception 'Only an Owner draft or a closed proposal can be opened here.';
    end if;
    select count(*) into v_option_count
    from public.voting_options where proposal_id = p_proposal_id;
    if v_option_count <> 1 then
      raise exception 'Proposal must have exactly one technical voting option.';
    end if;
    if v_proposal.ends_at is not null and v_proposal.ends_at <= now() then
      raise exception 'Proposal closing time has already passed.';
    end if;
  end if;

  update public.voting_proposals
  set status = p_status,
      results_published = case when p_status = 'open' then false else results_published end
  where id = p_proposal_id
  returning * into v_proposal;

  return v_proposal;
end;
$function$;

revoke all on function public.create_proposal_with_option(text,text,text,text,text,timestamptz,timestamptz,boolean) from public, anon;
grant execute on function public.create_proposal_with_option(text,text,text,text,text,timestamptz,timestamptz,boolean) to authenticated;

revoke all on function public.submit_proposal_for_review(uuid) from public, anon;
revoke all on function public.review_proposal(uuid,text) from public, anon;
revoke all on function public.set_proposal_status(uuid,text) from public, anon;
grant execute on function public.submit_proposal_for_review(uuid) to authenticated;
grant execute on function public.review_proposal(uuid,text) to authenticated;
grant execute on function public.set_proposal_status(uuid,text) to authenticated;

-- Restrict proposal-images without changing authorization for other buckets.
-- Images use unique paths; direct object updates are disabled for this bucket.
drop policy if exists pps_proposal_images_insert_allowed on storage.objects;
create policy pps_proposal_images_insert_allowed
on storage.objects as permissive for insert to authenticated
with check (
  bucket_id = 'proposal-images'
  and name ~ ('^proposals/' || auth.uid()::text || '/[^/]+$')
  and metadata ->> 'mimetype' = any (array['image/jpeg','image/png','image/webp']::text[])
  and coalesce(metadata ->> 'size', '') ~ '^[0-9]+$'
  and (metadata ->> 'size')::bigint <= 5242880
  and private.pps_has_role(array['owner','coowner','admin']::text[])
);
drop policy if exists pps_proposal_images_insert_ceiling on storage.objects;
create policy pps_proposal_images_insert_ceiling
on storage.objects as restrictive for insert to authenticated
with check (
  bucket_id <> 'proposal-images'
  or (
    bucket_id = 'proposal-images'
    and name ~ ('^proposals/' || auth.uid()::text || '/[^/]+$')
    and metadata ->> 'mimetype' = any (array['image/jpeg','image/png','image/webp']::text[])
    and coalesce(metadata ->> 'size', '') ~ '^[0-9]+$'
    and (metadata ->> 'size')::bigint <= 5242880
    and private.pps_has_role(array['owner','coowner','admin']::text[])
  )
);

drop policy if exists pps_proposal_images_update_allowed on storage.objects;
drop policy if exists pps_proposal_images_update_ceiling on storage.objects;
create policy pps_proposal_images_update_ceiling
on storage.objects as restrictive for update to authenticated
using (bucket_id <> 'proposal-images')
with check (bucket_id <> 'proposal-images');

drop policy if exists pps_proposal_images_delete_allowed on storage.objects;
create policy pps_proposal_images_delete_allowed
on storage.objects as permissive for delete to authenticated
using (
  bucket_id = 'proposal-images'
  and (storage.foldername(name))[1] = 'proposals'
  and (
    private.pps_has_role(array['owner']::text[])
    or (
      (storage.foldername(name))[2] = auth.uid()::text
      and private.pps_has_role(array['coowner','admin']::text[])
    )
  )
);
drop policy if exists pps_proposal_images_delete_ceiling on storage.objects;
create policy pps_proposal_images_delete_ceiling
on storage.objects as restrictive for delete to authenticated
using (
  bucket_id <> 'proposal-images'
  or (
    bucket_id = 'proposal-images'
    and (storage.foldername(name))[1] = 'proposals'
    and (
      private.pps_has_role(array['owner']::text[])
      or (
        (storage.foldername(name))[2] = auth.uid()::text
        and private.pps_has_role(array['coowner','admin']::text[])
      )
    )
  )
);

-- Anonymous users cannot write proposal-images; other buckets keep their own policies.
drop policy if exists pps_proposal_images_anon_insert_deny on storage.objects;
create policy pps_proposal_images_anon_insert_deny
on storage.objects as restrictive for insert to anon
with check (bucket_id <> 'proposal-images');
drop policy if exists pps_proposal_images_anon_update_deny on storage.objects;
create policy pps_proposal_images_anon_update_deny
on storage.objects as restrictive for update to anon
using (bucket_id <> 'proposal-images')
with check (bucket_id <> 'proposal-images');
drop policy if exists pps_proposal_images_anon_delete_deny on storage.objects;
create policy pps_proposal_images_anon_delete_deny
on storage.objects as restrictive for delete to anon
using (bucket_id <> 'proposal-images');
-- Private audit log: only Owner can inspect the audit stream.
alter table public.admin_audit_log enable row level security;

drop policy if exists pps_audit_log_select_allowed on public.admin_audit_log;
create policy pps_audit_log_select_allowed
on public.admin_audit_log as permissive for select to authenticated
using (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_audit_log_select_ceiling on public.admin_audit_log;
create policy pps_audit_log_select_ceiling
on public.admin_audit_log as restrictive for select to authenticated
using (private.pps_has_role(array['owner']::text[]));

-- Trigger/private helpers are not Data API endpoints.
revoke all on function private.pps_guard_owner_role() from public, anon, authenticated;
revoke all on function private.pps_guard_admin_invite() from public, anon, authenticated;
revoke all on function private.pps_guard_participant_update() from public, anon, authenticated;
revoke all on function private.pps_audit_changed_fields() from public, anon, authenticated;
revoke all on function private.pps_guard_proposal_update() from public, anon, authenticated;

commit;

         or position(new.image_path in new.image_url) = 0 then
        raise exception 'Proposal image URL and Storage path must identify the same uploaded object.';
      end if;
      if not v_owner
         and (storage.foldername(new.image_path))[2] <> auth.uid()::text then
        raise exception 'Admin and Co-owner may reference only images uploaded in their own proposal folder.';
      end if;
    end if;
  end if;

  if new.results_published is distinct from old.results_published and not v_owner then
    raise exception 'Only Owner may publish or withdraw results.';
  end if;
  if new.results_published and new.status <> 'closed' then
    raise exception 'Results can only be published for a closed proposal.';
  end if;

  if new.status is distinct from old.status then
    if v_owner then
      if not (
        (old.status = 'draft' and new.status = 'open')
        or (old.status = 'pending_review' and new.status in ('open','draft','rejected'))
        or (old.status = 'rejected' and new.status = 'draft')
        or (old.status = 'open' and new.status = 'closed')
        or (old.status = 'closed' and new.status = 'open')
      ) then
        raise exception 'Invalid Owner proposal state transition: % -> %.', old.status, new.status;
      end if;
    elsif v_staff_author and old.status = 'draft' and new.status = 'pending_review' then
      if (v_new - array['status','updated_at']::text[])
         is distinct from
         (v_old - array['status','updated_at']::text[]) then
        raise exception 'Submitting for review cannot also alter proposal content.';
      end if;
      return new;
    else
      raise exception 'Only Owner may authorize proposal state transitions.';
    end if;
  end if;

  if v_owner then
    return new;
  end if;

  if not v_staff_author or old.status <> 'draft' or new.status <> 'draft' then
    raise exception 'Admin and Co-owner may edit only their own drafts.';
  end if;

  if (v_new - array['title','description','category','image_url','image_path','starts_at','ends_at','updated_at']::text[])
     is distinct from
     (v_old - array['title','description','category','image_url','image_path','starts_at','ends_at','updated_at']::text[]) then
    raise exception 'Only descriptive fields of an owned draft may be edited.';
  end if;

  return new;
end;
$function$;

drop trigger if exists pps_guard_proposal_update_before_write on public.voting_proposals;
create trigger pps_guard_proposal_update_before_write
before update on public.voting_proposals
for each row execute function private.pps_guard_proposal_update();

-- Atomically create a draft and its single technical option, optionally submitting
-- it for review. Storage upload happens first; the client removes that object if
-- this transaction fails.
create or replace function public.create_proposal_with_option(
  p_title text,
  p_description text,
  p_category text,
  p_image_url text,
  p_image_path text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_submit_for_review boolean default false
)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proposal public.voting_proposals%rowtype;
  v_title text := btrim(coalesce(p_title, ''));
begin
  if auth.uid() is null
     or not private.pps_has_role(array['owner','coowner','admin']::text[]) then
    raise exception 'Only authorized administrative roles may create proposals.';
  end if;

  if v_title = '' or char_length(v_title) > 140 then
    raise exception 'Proposal title is required and must not exceed 140 characters.';
  end if;
  if p_category is null or p_category not in ('prenda','nombre','libre') then
    raise exception 'Invalid proposal category.';
  end if;
  if p_description is not null and char_length(p_description) > 1200 then
    raise exception 'Proposal description is too long.';
  end if;
  if p_starts_at is not null and p_ends_at is not null and p_ends_at <= p_starts_at then
    raise exception 'Proposal closing time must be later than its opening time.';
  end if;

  if p_image_path is not null then
    if p_category <> 'prenda'
       or p_image_url is null
       or p_image_path !~ ('^proposals/' || auth.uid()::text || '/[^/]+$') then
      raise exception 'Proposal image path is not valid for this account.';
    end if;
  elsif p_image_url is not null then
    raise exception 'A proposal image URL requires a matching uploaded image path.';
  end if;

  if coalesce(p_submit_for_review, false)
     and not private.pps_has_role(array['admin','coowner']::text[]) then
    raise exception 'Only Admin or Co-owner may submit a proposal for Owner review.';
  end if;

  insert into public.voting_proposals
    (title, description, category, image_url, image_path, status,
     starts_at, ends_at, results_published, created_by)
  values
    (v_title, btrim(coalesce(p_description, '')), p_category, p_image_url, p_image_path,
     'draft', p_starts_at, p_ends_at, false, auth.uid())
  returning * into v_proposal;

  insert into public.voting_options
    (proposal_id, label, description, sort_order, created_by)
  values
    (v_proposal.id, 'Voto por esta propuesta', '', 0, auth.uid());

  if coalesce(p_submit_for_review, false) then
    update public.voting_proposals
    set status = 'pending_review'
    where id = v_proposal.id
    returning * into v_proposal;
  end if;

  insert into public.admin_audit_log
    (actor_id, action, table_name, record_id, record_data)
  values
    (auth.uid(), 'INSERT', 'voting_proposals', v_proposal.id,
     jsonb_build_object('changed_fields', jsonb_build_array(
       'title','description','category','image_url','status'
     )));

  return v_proposal;
end;
$function$;

-- Participants: staff can inspect the roster; students can inspect only their own
-- linked row. Restrictive policies cap all older permissive policies.
alter table public.participants enable row level security;

drop policy if exists pps_participants_select_allowed on public.participants;
create policy pps_participants_select_allowed
on public.participants as permissive for select to authenticated
using (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
);
drop policy if exists pps_participants_select_ceiling on public.participants;
create policy pps_participants_select_ceiling
on public.participants as restrictive for select to authenticated
using (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
);

drop policy if exists pps_participants_update_allowed on public.participants;
create policy pps_participants_update_allowed
on public.participants as permissive for update to authenticated
using (
  private.pps_has_role(array['owner','admin','coowner']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
)
with check (
  private.pps_has_role(array['owner','admin','coowner']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
);
drop policy if exists pps_participants_update_ceiling on public.participants;
create policy pps_participants_update_ceiling
on public.participants as restrictive for update to authenticated
using (
  private.pps_has_role(array['owner','admin','coowner']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
)
with check (
  private.pps_has_role(array['owner','admin','coowner']::text[])
  or (private.pps_has_role(array['student']::text[]) and user_id = auth.uid())
);

drop policy if exists pps_participants_insert_allowed on public.participants;
create policy pps_participants_insert_allowed
on public.participants as permissive for insert to authenticated
with check (private.pps_has_role(array['owner','coowner']::text[]));
drop policy if exists pps_participants_insert_ceiling on public.participants;
create policy pps_participants_insert_ceiling
on public.participants as restrictive for insert to authenticated
with check (private.pps_has_role(array['owner','coowner']::text[]));

drop policy if exists pps_participants_delete_allowed on public.participants;
create policy pps_participants_delete_allowed
on public.participants as permissive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_participants_delete_ceiling on public.participants;
create policy pps_participants_delete_ceiling
on public.participants as restrictive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));

-- user_roles: a user can read their own role; only Owner can inspect/manage others.
alter table public.user_roles enable row level security;

drop policy if exists pps_user_roles_select_allowed on public.user_roles;
create policy pps_user_roles_select_allowed
on public.user_roles as permissive for select to authenticated
using (user_id = auth.uid() or private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_user_roles_select_ceiling on public.user_roles;
create policy pps_user_roles_select_ceiling
on public.user_roles as restrictive for select to authenticated
using (user_id = auth.uid() or private.pps_has_role(array['owner']::text[]));

drop policy if exists pps_user_roles_insert_allowed on public.user_roles;
create policy pps_user_roles_insert_allowed
on public.user_roles as permissive for insert to authenticated
with check (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_user_roles_insert_ceiling on public.user_roles;
create policy pps_user_roles_insert_ceiling
on public.user_roles as restrictive for insert to authenticated
with check (private.pps_has_role(array['owner']::text[]));

drop policy if exists pps_user_roles_update_allowed on public.user_roles;
create policy pps_user_roles_update_allowed
on public.user_roles as permissive for update to authenticated
using (private.pps_has_role(array['owner']::text[]))
with check (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_user_roles_update_ceiling on public.user_roles;
create policy pps_user_roles_update_ceiling
on public.user_roles as restrictive for update to authenticated
using (private.pps_has_role(array['owner']::text[]))
with check (private.pps_has_role(array['owner']::text[]));

drop policy if exists pps_user_roles_delete_allowed on public.user_roles;
create policy pps_user_roles_delete_allowed
on public.user_roles as permissive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_user_roles_delete_ceiling on public.user_roles;
create policy pps_user_roles_delete_ceiling
on public.user_roles as restrictive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));

-- Administrative invitations: only Owner/Co-owner see the team. Admin is not a
-- principal for role invitations, and Co-owner cannot invite another Co-owner.
alter table public.admin_invites enable row level security;

drop policy if exists pps_admin_invites_select_allowed on public.admin_invites;
create policy pps_admin_invites_select_allowed
on public.admin_invites as permissive for select to authenticated
using (private.pps_has_role(array['owner','coowner']::text[]));
drop policy if exists pps_admin_invites_select_claimant on public.admin_invites;
create policy pps_admin_invites_select_claimant
on public.admin_invites as permissive for select to authenticated
using (
  claimed_at is null
  and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
);
drop policy if exists pps_admin_invites_select_ceiling on public.admin_invites;
create policy pps_admin_invites_select_ceiling
on public.admin_invites as restrictive for select to authenticated
using (
  private.pps_has_role(array['owner','coowner']::text[])
  or (
    claimed_at is null
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
);

drop policy if exists pps_admin_invites_insert_allowed on public.admin_invites;
create policy pps_admin_invites_insert_allowed
on public.admin_invites as permissive for insert to authenticated
with check (private.pps_has_role(array['owner','coowner']::text[]));
drop policy if exists pps_admin_invites_insert_ceiling on public.admin_invites;
create policy pps_admin_invites_insert_ceiling
on public.admin_invites as restrictive for insert to authenticated
with check (private.pps_has_role(array['owner','coowner']::text[]));

drop policy if exists pps_admin_invites_update_allowed on public.admin_invites;
create policy pps_admin_invites_update_allowed
on public.admin_invites as permissive for update to authenticated
using (
  private.pps_has_role(array['owner']::text[])
  or (
    claimed_at is null
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
)
with check (
  private.pps_has_role(array['owner']::text[])
  or (
    claimed_at is not null
    and claimed_by = auth.uid()
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and role::text in ('admin','coowner')
  )
);
drop policy if exists pps_admin_invites_update_ceiling on public.admin_invites;
create policy pps_admin_invites_update_ceiling
on public.admin_invites as restrictive for update to authenticated
using (
  private.pps_has_role(array['owner']::text[])
  or (
    claimed_at is null
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
)
with check (
  private.pps_has_role(array['owner']::text[])
  or (
    claimed_at is not null
    and claimed_by = auth.uid()
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and role::text in ('admin','coowner')
  )
);

drop policy if exists pps_admin_invites_delete_allowed on public.admin_invites;
create policy pps_admin_invites_delete_allowed
on public.admin_invites as permissive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_admin_invites_delete_ceiling on public.admin_invites;
create policy pps_admin_invites_delete_ceiling
on public.admin_invites as restrictive for delete to authenticated
using (private.pps_has_role(array['owner']::text[]));

-- Proposal visibility: the public sees only open proposals. Staff may inspect
-- all lifecycle states; the restrictive ceiling also clamps older broad policies.
alter table public.voting_proposals enable row level security;

drop policy if exists pps_proposals_read_allowed on public.voting_proposals;
create policy pps_proposals_read_allowed
on public.voting_proposals as permissive for select to anon, authenticated
using (status = 'open' or results_published = true);
drop policy if exists pps_proposals_staff_read_allowed on public.voting_proposals;
create policy pps_proposals_staff_read_allowed
on public.voting_proposals as permissive for select to authenticated
using (private.pps_has_role(array['owner','coowner','admin']::text[]));
drop policy if exists pps_proposals_read_ceiling_anon on public.voting_proposals;
create policy pps_proposals_read_ceiling_anon
on public.voting_proposals as restrictive for select to anon
using (status = 'open' or results_published = true);
drop policy if exists pps_proposals_read_ceiling_authenticated on public.voting_proposals;
create policy pps_proposals_read_ceiling_authenticated
on public.voting_proposals as restrictive for select to authenticated
using (status = 'open' or results_published = true or private.pps_has_role(array['owner','coowner','admin']::text[]));

drop policy if exists pps_proposals_insert_allowed on public.voting_proposals;
create policy pps_proposals_insert_allowed
on public.voting_proposals as permissive for insert to authenticated
with check (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  and status = 'draft'
  and created_by = auth.uid()
  and coalesce(results_published, false) = false
);
drop policy if exists pps_proposals_insert_ceiling on public.voting_proposals;
create policy pps_proposals_insert_ceiling
on public.voting_proposals as restrictive for insert to authenticated
with check (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  and status = 'draft'
  and created_by = auth.uid()
  and coalesce(results_published, false) = false
);

-- Direct inserts could bypass atomic option creation. Client writes must use the
-- SECURITY DEFINER transaction above, which creates one and only one ballot option.
drop policy if exists pps_proposals_atomic_insert_only on public.voting_proposals;
create policy pps_proposals_atomic_insert_only
on public.voting_proposals as restrictive for insert to authenticated
with check (false);

drop policy if exists pps_proposals_update_allowed on public.voting_proposals;
create policy pps_proposals_update_allowed
on public.voting_proposals as permissive for update to authenticated
using (
  private.pps_has_role(array['owner']::text[])
  or (
    private.pps_has_role(array['coowner','admin']::text[])
    and created_by = auth.uid()
    and status = 'draft'
  )
)
with check (
  private.pps_has_role(array['owner']::text[])
  or (
    private.pps_has_role(array['coowner','admin']::text[])
    and created_by = auth.uid()
    and status in ('draft','pending_review')
  )
);
drop policy if exists pps_proposals_update_ceiling on public.voting_proposals;
create policy pps_proposals_update_ceiling
on public.voting_proposals as restrictive for update to authenticated
using (
  private.pps_has_role(array['owner']::text[])
  or (
    private.pps_has_role(array['coowner','admin']::text[])
    and created_by = auth.uid()
    and status = 'draft'
  )
)
with check (
  private.pps_has_role(array['owner']::text[])
  or (
    private.pps_has_role(array['coowner','admin']::text[])
    and created_by = auth.uid()
    and status in ('draft','pending_review')
  )
);

drop policy if exists pps_proposals_delete_allowed on public.voting_proposals;
create policy pps_proposals_delete_allowed
on public.voting_proposals as permissive for delete to authenticated
using (
  (
    (private.pps_has_role(array['owner']::text[]) and status in ('draft','rejected'))
    or
    (private.pps_has_role(array['admin','coowner']::text[]) and created_by = auth.uid() and status = 'draft')
  )
  and not exists (select 1 from public.votes v where v.proposal_id = id)
);
drop policy if exists pps_proposals_delete_ceiling on public.voting_proposals;
create policy pps_proposals_delete_ceiling
on public.voting_proposals as restrictive for delete to authenticated
using (
  (
    (private.pps_has_role(array['owner']::text[]) and status in ('draft','rejected'))
    or
    (private.pps_has_role(array['admin','coowner']::text[]) and created_by = auth.uid() and status = 'draft')
  )
  and not exists (select 1 from public.votes v where v.proposal_id = id)
);

-- Options are visible only when their proposal is open, or to staff. The unique
-- index above prevents accidental duplicate technical ballot options.
alter table public.voting_options enable row level security;

drop policy if exists pps_options_read_allowed on public.voting_options;
create policy pps_options_read_allowed
on public.voting_options as permissive for select to anon, authenticated
using (
  exists (
    select 1 from public.voting_proposals p
    where p.id = proposal_id
      and (p.status = 'open' or p.results_published = true
        or private.pps_has_role(array['owner','coowner','admin']::text[]))
  )
);
drop policy if exists pps_options_read_ceiling on public.voting_options;
create policy pps_options_read_ceiling
on public.voting_options as restrictive for select to anon, authenticated
using (
  exists (
    select 1 from public.voting_proposals p
    where p.id = proposal_id
      and (p.status = 'open' or p.results_published = true
        or private.pps_has_role(array['owner','coowner','admin']::text[]))
  )
);

drop policy if exists pps_options_insert_allowed on public.voting_options;
create policy pps_options_insert_allowed
on public.voting_options as permissive for insert to authenticated
with check (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  and created_by = auth.uid()
  and exists (
    select 1 from public.voting_proposals p
    where p.id = proposal_id
      and p.status = 'draft'
      and (p.created_by = auth.uid() or private.pps_has_role(array['owner']::text[]))
  )
);
drop policy if exists pps_options_insert_ceiling on public.voting_options;
create policy pps_options_insert_ceiling
on public.voting_options as restrictive for insert to authenticated
with check (
  private.pps_has_role(array['owner','coowner','admin']::text[])
  and created_by = auth.uid()
  and exists (
    select 1 from public.voting_proposals p
    where p.id = proposal_id
      and p.status = 'draft'
      and (p.created_by = auth.uid() or private.pps_has_role(array['owner']::text[]))
  )
);

drop policy if exists pps_options_atomic_insert_only on public.voting_options;
create policy pps_options_atomic_insert_only
on public.voting_options as restrictive for insert to authenticated
with check (false);

-- Ballot options are immutable once created. The atomic proposal RPC is the
-- only client-facing creation path; cascade deletes follow parent proposal deletion.
drop policy if exists pps_options_update_ceiling on public.voting_options;
create policy pps_options_update_ceiling
on public.voting_options as restrictive for update to authenticated
using (false) with check (false);
drop policy if exists pps_options_delete_ceiling on public.voting_options;
create policy pps_options_delete_ceiling
on public.voting_options as restrictive for delete to authenticated
using (false);

-- Dedicated lifecycle RPCs. SECURITY DEFINER is isolated to the private schema,
-- uses a fixed search_path and checks auth.uid()/database roles explicitly.
create or replace function public.submit_proposal_for_review(p_proposal_id uuid)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proposal public.voting_proposals%rowtype;
begin
  if auth.uid() is null
     or not private.pps_has_role(array['admin','coowner']::text[]) then
    raise exception 'Only Admin or Co-owner may submit a proposal for review.';
  end if;

  select * into v_proposal
  from public.voting_proposals
  where id = p_proposal_id
    and created_by = auth.uid()
    and status = 'draft'
  for update;

  if v_proposal.id is null then
    raise exception 'Owned draft not found or no longer editable.';
  end if;

  update public.voting_proposals
  set status = 'pending_review'
  where id = p_proposal_id
  returning * into v_proposal;

  return v_proposal;
end;
$function$;

create or replace function public.review_proposal(p_proposal_id uuid, p_decision text)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proposal public.voting_proposals%rowtype;
  v_option_count bigint;
begin
  if auth.uid() is null
     or not private.pps_has_role(array['owner']::text[]) then
    raise exception 'Only Owner may review proposals.';
  end if;

  if p_decision is null or p_decision not in ('open','draft','rejected') then
    raise exception 'Invalid proposal review decision.';
  end if;

  select * into v_proposal
  from public.voting_proposals
  where id = p_proposal_id and status = 'pending_review'
  for update;

  if v_proposal.id is null then
    raise exception 'Proposal is not waiting for Owner review.';
  end if;

  if p_decision = 'open' then
    select count(*) into v_option_count
    from public.voting_options where proposal_id = p_proposal_id;
    if v_option_count <> 1 then
      raise exception 'Proposal must have exactly one technical voting option.';
    end if;
    if v_proposal.ends_at is not null and v_proposal.ends_at <= now() then
      raise exception 'Proposal closing time has already passed.';
    end if;
  end if;

  update public.voting_proposals
  set status = p_decision,
      results_published = case when p_decision = 'open' then false else results_published end
  where id = p_proposal_id
  returning * into v_proposal;

  return v_proposal;
end;
$function$;

create or replace function public.set_proposal_status(p_proposal_id uuid, p_status text)
returns public.voting_proposals
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proposal public.voting_proposals%rowtype;
  v_option_count bigint;
begin
  if auth.uid() is null
     or not private.pps_has_role(array['owner']::text[]) then
    raise exception 'Only Owner may open, close or reopen voting.';
  end if;

  if p_status not in ('open','closed') then
    raise exception 'Invalid proposal status operation.';
  end if;

  select * into v_proposal
  from public.voting_proposals
  where id = p_proposal_id
  for update;

  if v_proposal.id is null then
    raise exception 'Proposal not found.';
  end if;

  if p_status = 'closed' and v_proposal.status <> 'open' then
    raise exception 'Only an open proposal can be closed.';
  end if;

  if p_status = 'open' then
    if v_proposal.status not in ('draft','closed') then
      raise exception 'Only an Owner draft or a closed proposal can be opened here.';
    end if;
    select count(*) into v_option_count
    from public.voting_options where proposal_id = p_proposal_id;
    if v_option_count <> 1 then
      raise exception 'Proposal must have exactly one technical voting option.';
    end if;
    if v_proposal.ends_at is not null and v_proposal.ends_at <= now() then
      raise exception 'Proposal closing time has already passed.';
    end if;
  end if;

  update public.voting_proposals
  set status = p_status,
      results_published = case when p_status = 'open' then false else results_published end
  where id = p_proposal_id
  returning * into v_proposal;

  return v_proposal;
end;
$function$;

revoke all on function public.create_proposal_with_option(text,text,text,text,text,timestamptz,timestamptz,boolean) from public, anon;
grant execute on function public.create_proposal_with_option(text,text,text,text,text,timestamptz,timestamptz,boolean) to authenticated;

revoke all on function public.submit_proposal_for_review(uuid) from public, anon;
revoke all on function public.review_proposal(uuid,text) from public, anon;
revoke all on function public.set_proposal_status(uuid,text) from public, anon;
grant execute on function public.submit_proposal_for_review(uuid) to authenticated;
grant execute on function public.review_proposal(uuid,text) to authenticated;
grant execute on function public.set_proposal_status(uuid,text) to authenticated;

-- Restrict proposal-images without changing authorization for other buckets.
-- Images use unique paths; direct object updates are disabled for this bucket.
drop policy if exists pps_proposal_images_insert_allowed on storage.objects;
create policy pps_proposal_images_insert_allowed
on storage.objects as permissive for insert to authenticated
with check (
  bucket_id = 'proposal-images'
  and name ~ ('^proposals/' || auth.uid()::text || '/[^/]+$')
  and metadata ->> 'mimetype' = any (array['image/jpeg','image/png','image/webp']::text[])
  and coalesce(metadata ->> 'size', '') ~ '^[0-9]+$'
  and (metadata ->> 'size')::bigint <= 5242880
  and private.pps_has_role(array['owner','coowner','admin']::text[])
);
drop policy if exists pps_proposal_images_insert_ceiling on storage.objects;
create policy pps_proposal_images_insert_ceiling
on storage.objects as restrictive for insert to authenticated
with check (
  bucket_id <> 'proposal-images'
  or (
    bucket_id = 'proposal-images'
    and name ~ ('^proposals/' || auth.uid()::text || '/[^/]+$')
    and metadata ->> 'mimetype' = any (array['image/jpeg','image/png','image/webp']::text[])
    and coalesce(metadata ->> 'size', '') ~ '^[0-9]+$'
    and (metadata ->> 'size')::bigint <= 5242880
    and private.pps_has_role(array['owner','coowner','admin']::text[])
  )
);

drop policy if exists pps_proposal_images_update_allowed on storage.objects;
drop policy if exists pps_proposal_images_update_ceiling on storage.objects;
create policy pps_proposal_images_update_ceiling
on storage.objects as restrictive for update to authenticated
using (bucket_id <> 'proposal-images')
with check (bucket_id <> 'proposal-images');

drop policy if exists pps_proposal_images_delete_allowed on storage.objects;
create policy pps_proposal_images_delete_allowed
on storage.objects as permissive for delete to authenticated
using (
  bucket_id = 'proposal-images'
  and (storage.foldername(name))[1] = 'proposals'
  and (
    private.pps_has_role(array['owner']::text[])
    or (
      (storage.foldername(name))[2] = auth.uid()::text
      and private.pps_has_role(array['coowner','admin']::text[])
    )
  )
);
drop policy if exists pps_proposal_images_delete_ceiling on storage.objects;
create policy pps_proposal_images_delete_ceiling
on storage.objects as restrictive for delete to authenticated
using (
  bucket_id <> 'proposal-images'
  or (
    bucket_id = 'proposal-images'
    and (storage.foldername(name))[1] = 'proposals'
    and (
      private.pps_has_role(array['owner']::text[])
      or (
        (storage.foldername(name))[2] = auth.uid()::text
        and private.pps_has_role(array['coowner','admin']::text[])
      )
    )
  )
);

-- Anonymous users cannot write proposal-images; other buckets keep their own policies.
drop policy if exists pps_proposal_images_anon_insert_deny on storage.objects;
create policy pps_proposal_images_anon_insert_deny
on storage.objects as restrictive for insert to anon
with check (bucket_id <> 'proposal-images');
drop policy if exists pps_proposal_images_anon_update_deny on storage.objects;
create policy pps_proposal_images_anon_update_deny
on storage.objects as restrictive for update to anon
using (bucket_id <> 'proposal-images')
with check (bucket_id <> 'proposal-images');
drop policy if exists pps_proposal_images_anon_delete_deny on storage.objects;
create policy pps_proposal_images_anon_delete_deny
on storage.objects as restrictive for delete to anon
using (bucket_id <> 'proposal-images');
-- Private audit log: only Owner can inspect the audit stream.
alter table public.admin_audit_log enable row level security;

drop policy if exists pps_audit_log_select_allowed on public.admin_audit_log;
create policy pps_audit_log_select_allowed
on public.admin_audit_log as permissive for select to authenticated
using (private.pps_has_role(array['owner']::text[]));
drop policy if exists pps_audit_log_select_ceiling on public.admin_audit_log;
create policy pps_audit_log_select_ceiling
on public.admin_audit_log as restrictive for select to authenticated
using (private.pps_has_role(array['owner']::text[]));

-- Trigger/private helpers are not Data API endpoints.
revoke all on function private.pps_guard_owner_role() from public, anon, authenticated;
revoke all on function private.pps_guard_admin_invite() from public, anon, authenticated;
revoke all on function private.pps_guard_participant_update() from public, anon, authenticated;
revoke all on function private.pps_audit_changed_fields() from public, anon, authenticated;
revoke all on function private.pps_guard_proposal_update() from public, anon, authenticated;

commit;
