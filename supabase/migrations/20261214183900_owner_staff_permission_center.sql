-- P.P.S: complete per-account delegation of staff permissions.
-- Every delegated permission is checked in the database; UI checks are only a convenience.
-- Owner identity, Owner-only authority and student voting identity remain protected.
begin;

create table if not exists private.staff_permission_overrides (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled_permissions text[] not null default '{}',
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
alter table private.staff_permission_overrides enable row level security;
revoke all on private.staff_permission_overrides from public, anon, authenticated;

create or replace function private.staff_permission_catalog()
returns text[]
language sql immutable
set search_path=''
as $function$
  select array[
    'dashboard:read',
    'participants:read','participants:create','participants:import',
    'participants:update:operational','participants:update:any',
    'participants:activate','participants:delete','participants:export',
    'proposals:read:own','proposals:read:any','proposals:create',
    'proposals:update:own','proposals:update:any','proposals:edit:live',
    'proposals:activate','proposals:open','proposals:close','proposals:delete:any',
    'proposals:publish','proposals:export',
    'proposals:images:upload','proposals:images:delete:own','proposals:images:delete:any',
    'voting:read','voting:review','voting:delete','voting:export',
    'results:read','results:manage','results:export',
    'invites:read','invites:create:admin','invites:create:coowner',
    'invites:cancel','invites:manage','roles:manage','audit:read','audit:export'
  ]::text[];
$function$;

create or replace function private.staff_default_permissions(p_role public.app_role)
returns text[]
language sql immutable
set search_path=''
as $function$
  select case p_role
    when 'coowner'::public.app_role then array[
      'dashboard:read','participants:read','participants:create','participants:import',
      'participants:update:operational','participants:export',
      'proposals:read:own','proposals:create','proposals:update:own','proposals:activate','proposals:export',
      'proposals:images:upload','proposals:images:delete:own',
      'invites:read','invites:create:admin'
    ]::text[]
    when 'admin'::public.app_role then array[
      'dashboard:read','participants:read','participants:create','participants:import',
      'participants:update:operational','participants:export',
      'proposals:read:own','proposals:create','proposals:update:own','proposals:activate','proposals:export',
      'proposals:images:upload','proposals:images:delete:own'
    ]::text[]
    else '{}'::text[]
  end;
$function$;

create or replace function private.staff_user_has_permission(p_user_id uuid, p_permission text)
returns boolean
language plpgsql stable security definer
set search_path=''
as $function$
declare
  v_role public.app_role;
  v_override text[];
begin
  if p_user_id is null or p_permission is null then return false; end if;
  select role into v_role from public.user_roles where user_id=p_user_id;
  if v_role is null then return false; end if;
  if v_role='owner'::public.app_role then return true; end if;
  if v_role not in ('coowner'::public.app_role,'admin'::public.app_role) then return false; end if;

  select enabled_permissions into v_override
  from private.staff_permission_overrides where user_id=p_user_id;
  if found then return p_permission=any(v_override); end if;
  return p_permission=any(private.staff_default_permissions(v_role));
end;
$function$;

create or replace function private.has_permission(p_permission text)
returns boolean
language sql stable security definer
set search_path=''
as $function$
  select private.staff_user_has_permission(auth.uid(),p_permission);
$function$;

create or replace function public.get_my_permissions()
returns text[]
language plpgsql stable security definer
set search_path=''
as $function$
declare
  v_role public.app_role;
  v_permissions text[];
begin
  if auth.uid() is null then return '{}'::text[]; end if;
  select role into v_role from public.user_roles where user_id=auth.uid();
  if v_role='owner'::public.app_role then
    return private.staff_permission_catalog() || array['permissions:manage','roles:manage:owner'];
  end if;
  if v_role not in ('coowner'::public.app_role,'admin'::public.app_role) then
    return array['profile:read:own','profile:update:own','votes:create']::text[];
  end if;
  select enabled_permissions into v_permissions
  from private.staff_permission_overrides where user_id=auth.uid();
  if found then return v_permissions; end if;
  return private.staff_default_permissions(v_role);
end;
$function$;
revoke all on function public.get_my_permissions() from public,anon;
grant execute on function public.get_my_permissions() to authenticated;

create or replace function public.owner_list_staff_permissions()
returns jsonb
language plpgsql stable security definer
set search_path=''
as $function$
declare v_result jsonb;
begin
  if auth.uid() is null or not private.has_any_role(array['owner']::public.app_role[]) then
    raise exception 'Only Owner can manage staff permissions.';
  end if;

  with members as (
    select ur.user_id, u.email, ur.role,
      coalesce(ov.enabled_permissions,private.staff_default_permissions(ur.role)) as permissions
    from public.user_roles ur
    join auth.users u on u.id=ur.user_id
    left join private.staff_permission_overrides ov on ov.user_id=ur.user_id
    where ur.role in ('coowner'::public.app_role,'admin'::public.app_role)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id',m.user_id,'email',m.email,'role',m.role::text,
    'permission_key',permission_key,'enabled',permission_key=any(m.permissions)
  ) order by m.role::text,m.email,permission_key),'[]'::jsonb)
  into v_result
  from members m
  cross join unnest(private.staff_permission_catalog()) as permission_key;
  return v_result;
end;
$function$;
revoke all on function public.owner_list_staff_permissions() from public,anon;
grant execute on function public.owner_list_staff_permissions() to authenticated;

create or replace function public.owner_set_staff_permissions(p_user_id uuid,p_enabled_permissions text[])
returns void
language plpgsql security definer
set search_path=''
as $function$
declare v_role public.app_role; v_permissions text[]; v_previous_permissions text[];
begin
  if auth.uid() is null or not private.has_any_role(array['owner']::public.app_role[]) then
    raise exception 'Only Owner can change staff permissions.';
  end if;
  select role into v_role from public.user_roles where user_id=p_user_id for update;
  if v_role not in ('coowner'::public.app_role,'admin'::public.app_role) then
    raise exception 'Permissions can only be configured for Admin or Co-owner accounts.';
  end if;

  select enabled_permissions into v_previous_permissions
  from private.staff_permission_overrides where user_id=p_user_id;
  if not found then v_previous_permissions:=private.staff_default_permissions(v_role); end if;

  select coalesce(array_agg(distinct permission_key),'{}'::text[])
  into v_permissions
  from unnest(coalesce(p_enabled_permissions,'{}'::text[])) as permission_key;
  if not (v_permissions <@ private.staff_permission_catalog()) then
    raise exception 'The permission list contains an unsupported capability.';
  end if;

  insert into private.staff_permission_overrides(user_id,enabled_permissions,updated_by,updated_at)
  values(p_user_id,v_permissions,auth.uid(),now())
  on conflict(user_id) do update
    set enabled_permissions=excluded.enabled_permissions,
        updated_by=excluded.updated_by,updated_at=now();

  insert into public.admin_audit_log(actor_id,action,table_name,record_id,record_data)
  values(auth.uid(),'UPDATE','staff_permission_overrides',p_user_id,
    jsonb_build_object('role',v_role::text,'before',v_previous_permissions,'after',v_permissions));
end;
$function$;
revoke all on function public.owner_set_staff_permissions(uuid,text[]) from public,anon;
grant execute on function public.owner_set_staff_permissions(uuid,text[]) to authenticated;

create or replace function public.owner_reset_staff_permissions(p_user_id uuid)
returns void
language plpgsql security definer
set search_path=''
as $function$
declare v_role public.app_role; v_previous_permissions text[];
begin
  if auth.uid() is null or not private.has_any_role(array['owner']::public.app_role[]) then
    raise exception 'Only Owner can reset staff permissions.';
  end if;
  select role into v_role from public.user_roles where user_id=p_user_id for update;
  if v_role not in ('coowner'::public.app_role,'admin'::public.app_role) then
    raise exception 'Only Admin or Co-owner permissions can be reset.';
  end if;
  select enabled_permissions into v_previous_permissions from private.staff_permission_overrides where user_id=p_user_id;
  delete from private.staff_permission_overrides where user_id=p_user_id;
  insert into public.admin_audit_log(actor_id,action,table_name,record_id,record_data)
  values(auth.uid(),'UPDATE','staff_permission_overrides',p_user_id,
    jsonb_build_object('role',v_role::text,'before',coalesce(v_previous_permissions,private.staff_default_permissions(v_role)),
      'after',private.staff_default_permissions(v_role),'reset_to_defaults',true));
end;
$function$;
revoke all on function public.owner_reset_staff_permissions(uuid) from public,anon;
grant execute on function public.owner_reset_staff_permissions(uuid) to authenticated;

-- Safe staff-role assignment: never permits creation, promotion or alteration of an Owner.
create or replace function public.owner_set_staff_role(p_user_id uuid,p_next_role public.app_role)
returns void
language plpgsql security definer
set search_path=''
as $function$
declare v_current_role public.app_role;
begin
  if auth.uid() is null or not (
    private.has_any_role(array['owner']::public.app_role[]) or private.has_permission('roles:manage')
  ) then raise exception 'Insufficient permission to manage staff roles.'; end if;
  if p_next_role not in ('admin'::public.app_role,'coowner'::public.app_role,'student'::public.app_role) then
    raise exception 'Owner role is protected and cannot be assigned here.';
  end if;
  select role into v_current_role from public.user_roles where user_id=p_user_id for update;
  if v_current_role is null then raise exception 'Target account has no assigned role.'; end if;
  if v_current_role='owner'::public.app_role then raise exception 'The Owner account is protected.'; end if;
  if p_next_role='admin'::public.app_role and v_current_role<>'admin'::public.app_role
     and exists(select 1 from public.user_roles where role='admin'::public.app_role and user_id<>p_user_id) then
    raise exception 'The institutional Admin position is already occupied.';
  end if;
  update public.user_roles set role=p_next_role,assigned_by=auth.uid() where user_id=p_user_id;
  if p_next_role='student'::public.app_role then
    delete from public.admin_invites where claimed_by=p_user_id;
    delete from private.staff_permission_overrides where user_id=p_user_id;
  else
    update public.admin_invites set role=p_next_role where claimed_by=p_user_id;
  end if;
end;
$function$;
revoke all on function public.owner_set_staff_role(uuid,public.app_role) from public,anon;
grant execute on function public.owner_set_staff_role(uuid,public.app_role) to authenticated;

create or replace function public.owner_list_staff_roles()
returns jsonb
language plpgsql stable security definer
set search_path=''
as $function$
declare v_result jsonb;
begin
  if auth.uid() is null or not (
    private.has_any_role(array['owner']::public.app_role[]) or private.has_permission('roles:manage')
  ) then
    raise exception 'Insufficient permission to list administrative roles.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id',ur.user_id,'claimed_by',ur.user_id,'email',u.email,'role',ur.role::text,
    'assigned_by',ur.assigned_by,'created_at',ur.created_at,'claimed_at',ur.created_at
  ) order by ur.role::text,u.email),'[]'::jsonb)
  into v_result
  from public.user_roles ur
  join auth.users u on u.id=ur.user_id
  where ur.role in ('admin'::public.app_role,'coowner'::public.app_role);
  return v_result;
end;
$function$;
revoke all on function public.owner_list_staff_roles() from public,anon;
grant execute on function public.owner_list_staff_roles() to authenticated;

-- Account invite claim is valid only while its creator still holds that invitation capability.
create or replace function private.claim_admin_invite_impl()
returns public.app_role
language plpgsql security definer
set search_path='pg_catalog','public','private'
as $function$
declare
  current_email text:=lower(coalesce(auth.jwt()->>'email',''));
  invite_row public.admin_invites%rowtype;
  v_creator_role public.app_role;
  v_permission text;
begin
  if auth.uid() is null or current_email='' then raise exception 'Authentication required'; end if;
  select * into invite_row from public.admin_invites
  where email=current_email and claimed_at is null
  order by created_at desc limit 1 for update;
  if invite_row.id is null then
    return (select role from public.user_roles where user_id=auth.uid());
  end if;
  select role into v_creator_role from public.user_roles where user_id=invite_row.created_by;
  v_permission:=case invite_row.role
    when 'admin'::public.app_role then 'invites:create:admin'
    when 'coowner'::public.app_role then 'invites:create:coowner'
    else 'roles:manage' end;
  if v_creator_role is distinct from 'owner'::public.app_role
     and not private.staff_user_has_permission(invite_row.created_by,v_permission) then
    raise exception 'The invitation creator no longer has permission to grant this role.';
  end if;
  if invite_row.role='admin'::public.app_role
     and exists(select 1 from public.user_roles where role='admin'::public.app_role and user_id<>auth.uid()) then
    raise exception 'The institutional Admin position is already occupied.';
  end if;
  update public.user_roles set role=invite_row.role,assigned_by=invite_row.created_by where user_id=auth.uid();
  update public.admin_invites set claimed_by=auth.uid(),claimed_at=now() where id=invite_row.id;
  return invite_row.role;
end;
$function$;

-- Granular checks for existing definer RPC implementations.
do $permissions_migration$
declare
  v_definition text;
  v_old text;
  v_new text;
begin
  -- Participant profile editing.
  v_definition:=pg_get_functiondef('private.update_participant_profile_impl(uuid,text,text,text,text,text,text,boolean)'::regprocedure);
  v_old:='if v_user_id is null' || chr(10) || '     or not private.has_any_role(array[''owner'',''coowner'',''admin'']::public.app_role[]) then';
  v_new:='if v_user_id is null or not (v_is_owner or private.has_permission(''participants:update:operational'') or private.has_permission(''participants:update:any'')) then';
  if position(v_old in v_definition)=0 then raise exception 'Could not locate participant-edit role guard'; end if;
  v_definition:=replace(v_definition,v_old,v_new);
  v_old:='if p_is_active is not null and not v_is_owner then';
  v_new:='if p_is_active is not null and not (v_is_owner or private.has_permission(''participants:activate'')) then';
  if position(v_old in v_definition)=0 then raise exception 'Could not locate participant activation guard'; end if;
  v_definition:=replace(v_definition,v_old,v_new);
  execute v_definition;

  -- Proposal creation.
  v_definition:=pg_get_functiondef('private.create_proposal_with_option_impl(text,text,text,text,timestamptz,timestamptz,text)'::regprocedure);
  v_old:='if v_user_id is null' || chr(10) || '     or not private.has_any_role(array[''owner'',''coowner'',''admin'']::public.app_role[]) then';
  v_new:='if v_user_id is null or not private.has_permission(''proposals:create'') then';
  if position(v_old in v_definition)=0 then raise exception 'Could not locate proposal-create role guard'; end if;
  execute replace(v_definition,v_old,v_new);

  -- Proposal editing is owner-wide only when explicitly delegated. Otherwise author-only.
  v_definition:=pg_get_functiondef('private.update_proposal_draft_impl(uuid,text,text,text,text,timestamptz,timestamptz)'::regprocedure);
  v_old:='if v_user_id is null' || chr(10) || '     or not private.has_any_role(array[''owner'',''coowner'',''admin'']::public.app_role[]) then';
  v_new:='if v_user_id is null or not (private.has_permission(''proposals:update:own'') or private.has_permission(''proposals:update:any'')) then';
  if position(v_old in v_definition)=0 then raise exception 'Could not locate proposal-edit role guard'; end if;
  v_definition:=replace(v_definition,v_old,v_new);
  v_old:='if not private.has_any_role(array[''owner'']::public.app_role[])' || chr(10) || '     and v_proposal.created_by <> v_user_id then';
  v_new:='if not private.has_permission(''proposals:update:any'') and v_proposal.created_by <> v_user_id then';
  if position(v_old in v_definition)=0 then raise exception 'Could not locate proposal author guard'; end if;
  v_definition:=replace(v_definition,v_old,v_new);
  v_old:='if v_proposal.status not in (''draft'',''changes_requested'') then';
  v_new:='if v_proposal.status not in (''draft'',''changes_requested'') and not private.has_permission(''proposals:edit:live'') then';
  if position(v_old in v_definition)=0 then raise exception 'Could not locate proposal lifecycle edit guard'; end if;
  execute replace(v_definition,v_old,v_new);

  -- Proposal open and close permissions are independent and no longer require a review record.
  v_definition:=pg_get_functiondef('private.set_proposal_status_impl(uuid,text)'::regprocedure);
  v_old:='if auth.uid() is null' || chr(10) || '     or not private.has_any_role(array[''owner'']::public.app_role[]) then';
  v_new:='if auth.uid() is null or (v_status=''open'' and not private.has_permission(''proposals:open'')) or (v_status=''closed'' and not private.has_permission(''proposals:close'')) then';
  if position(v_old in v_definition)=0 then raise exception 'Could not locate proposal lifecycle guard'; end if;
  v_definition:=replace(v_definition,v_old,v_new);
  v_old:='if v_proposal.status not in (''approved'',''closed'') or v_proposal.reviewed_by is null then' || chr(10) || '      raise exception ''Only a proposal approved by Owner can be opened.'';' || chr(10) || '    end if;';
  if position(v_old in v_definition)=0 then raise exception 'Could not locate mandatory proposal review gate'; end if;
  v_definition:=replace(v_definition,v_old,'-- Owner approval is no longer part of proposal activation.');
  execute v_definition;

  -- Vote moderation.
  v_definition:=pg_get_functiondef('private.review_vote_impl(uuid,text)'::regprocedure);
  v_old:='if auth.uid() is null' || chr(10) || '     or not private.has_any_role(array[''owner'']::public.app_role[]) then';
  v_new:='if auth.uid() is null or not private.has_permission(''voting:review'') then';
  if position(v_old in v_definition)=0 then raise exception 'Could not locate vote-review guard'; end if;
  execute replace(v_definition,v_old,v_new);

  -- Participant directory and internal aggregate dashboard.
  v_definition:=pg_get_functiondef('public.admin_list_participants(text,text,text,text,text,boolean,integer,integer)'::regprocedure);
  v_old:='not private.has_any_role(array[''owner'',''coowner'',''admin'']::public.app_role[])';
  v_new:='not (private.has_permission(''participants:read'') or private.has_permission(''participants:update:operational'') or private.has_permission(''participants:update:any'') or private.has_permission(''participants:activate'') or private.has_permission(''participants:delete'') or private.has_permission(''participants:export''))';
  if position(v_old in v_definition)=0 then raise exception 'Could not locate participant-directory guard'; end if;
  execute replace(v_definition,v_old,v_new);

  v_definition:=pg_get_functiondef('public.admin_vote_dashboard_summary()'::regprocedure);
  v_old:='not private.has_any_role(array[''owner'']::public.app_role[])';
  v_new:='not (private.has_permission(''results:read'') or private.has_permission(''results:manage'') or private.has_permission(''results:export''))';
  if position(v_old in v_definition)=0 then raise exception 'Could not locate results-summary guard'; end if;
  execute replace(v_definition,v_old,v_new);
end;
$permissions_migration$;

-- Owner can open any proposal without an approval record; staff may prepare only their own.
create or replace function private.activate_proposal_impl(p_proposal_id uuid)
returns public.voting_proposals
language plpgsql security definer set search_path=''
as $function$
declare
  v_user_id uuid:=auth.uid();
  v_proposal public.voting_proposals%rowtype;
begin
  if v_user_id is null or not private.has_permission('proposals:activate') then
    raise exception 'Insufficient permissions to activate proposals.';
  end if;
  select * into v_proposal from public.voting_proposals where id=p_proposal_id for update;
  if v_proposal.id is null then raise exception 'Proposal not found.'; end if;
  if not private.has_permission('proposals:update:any') and v_proposal.created_by<>v_user_id then
    raise exception 'You can only activate proposals you created.';
  end if;
  if v_proposal.status in ('open','closed') then
    raise exception 'Only proposals that have not entered voting can be activated.';
  end if;
  if not exists(select 1 from public.voting_options where proposal_id=p_proposal_id) then
    raise exception 'The proposal needs at least one voting option.';
  end if;
  update public.voting_proposals
  set status='approved',submitted_at=coalesce(submitted_at,now()),
      reviewed_at=null,reviewed_by=null,review_note=null,updated_at=now()
  where id=p_proposal_id returning * into v_proposal;
  return v_proposal;
end;
$function$;
revoke all on function private.activate_proposal_impl(uuid) from public,anon,authenticated;
grant execute on function private.activate_proposal_impl(uuid) to authenticated;

create or replace function public.activate_proposal(p_proposal_id uuid)
returns public.voting_proposals language sql security invoker set search_path=''
as $function$ select private.activate_proposal_impl(p_proposal_id); $function$;
revoke all on function public.activate_proposal(uuid) from public,anon,authenticated;
grant execute on function public.activate_proposal(uuid) to authenticated;

create or replace function private.proposal_has_votes(p_proposal_id uuid)
returns boolean
language sql stable security definer
set search_path=''
as $function$
  select auth.uid() is not null and exists(
    select 1 from public.votes v where v.proposal_id=p_proposal_id
  );
$function$;
revoke all on function private.proposal_has_votes(uuid) from public,anon;
grant execute on function private.proposal_has_votes(uuid) to authenticated;

create or replace function public.delete_proposal_without_votes(p_proposal_id uuid)
returns public.voting_proposals
language plpgsql security definer
set search_path=''
as $function$
declare v_proposal public.voting_proposals%rowtype;
begin
  if auth.uid() is null or not private.has_permission('proposals:delete:any') then
    raise exception 'Insufficient permission to delete proposals.';
  end if;
  select * into v_proposal from public.voting_proposals where id=p_proposal_id for update;
  if v_proposal.id is null then raise exception 'Proposal not found.'; end if;
  if private.proposal_has_votes(p_proposal_id) then
    raise exception 'A proposal with any recorded vote cannot be deleted.';
  end if;
  delete from public.voting_proposals where id=p_proposal_id;
  return v_proposal;
end;
$function$;
revoke all on function public.delete_proposal_without_votes(uuid) from public,anon;
grant execute on function public.delete_proposal_without_votes(uuid) to authenticated;

create or replace function public.set_proposal_results_published(p_proposal_id uuid,p_published boolean)
returns public.voting_proposals
language plpgsql security definer set search_path=''
as $function$
declare v_proposal public.voting_proposals%rowtype;
begin
  if auth.uid() is null or not private.has_permission('proposals:publish') then
    raise exception 'Insufficient permission to publish proposal results.';
  end if;
  select * into v_proposal from public.voting_proposals where id=p_proposal_id for update;
  if v_proposal.id is null then raise exception 'Proposal not found.'; end if;
  if p_published and v_proposal.status<>'closed' then
    raise exception 'A proposal must be closed before publishing its results.';
  end if;
  update public.voting_proposals set results_published=coalesce(p_published,false),updated_at=now()
  where id=p_proposal_id returning * into v_proposal;
  return v_proposal;
end;
$function$;
revoke all on function public.set_proposal_results_published(uuid,boolean) from public,anon;
grant execute on function public.set_proposal_results_published(uuid,boolean) to authenticated;

create or replace function public.find_existing_participant_emails(p_emails text[])
returns text[]
language plpgsql stable security definer
set search_path=''
as $function$
declare v_existing text[];
begin
  if auth.uid() is null or not private.has_permission('participants:import') then
    raise exception 'Insufficient permission to check participant import rows.';
  end if;
  if coalesce(cardinality(p_emails),0)>1000 then
    raise exception 'A single import check cannot exceed 1000 email addresses.';
  end if;
  select coalesce(array_agg(distinct lower(p.email)),'{}'::text[])
  into v_existing
  from public.participants p
  where lower(p.email)=any(
    select lower(btrim(candidate)) from unnest(coalesce(p_emails,'{}'::text[])) as candidate
  );
  return v_existing;
end;
$function$;
revoke all on function public.find_existing_participant_emails(text[]) from public,anon;
grant execute on function public.find_existing_participant_emails(text[]) to authenticated;

-- Row-level security: delegated reads and destructive writes are checked server-side.
drop policy if exists "participants visible to staff and themselves" on public.participants;
create policy "participants visible to permitted staff and themselves"
on public.participants for select to authenticated
using (
  user_id=(select auth.uid())
  or private.has_permission('participants:read')
  or private.has_permission('participants:update:operational')
  or private.has_permission('participants:update:any')
  or private.has_permission('participants:activate')
  or private.has_permission('participants:delete')
  or private.has_permission('participants:export')
  or private.has_permission('voting:read')
  or private.has_permission('voting:review')
  or private.has_permission('voting:delete')
  or private.has_permission('voting:export')
  or private.has_permission('audit:read')
  or private.has_permission('audit:export')
);

drop policy if exists "staff can add participants" on public.participants;
create policy "permitted staff can add participants"
on public.participants for insert to authenticated
with check (
  created_by=(select auth.uid()) and user_id is null
  and (private.has_permission('participants:create') or private.has_permission('participants:import'))
);

drop policy if exists "owner deletes participants" on public.participants;
create policy "permitted staff can delete participants"
on public.participants for delete to authenticated
using (private.has_permission('participants:delete'));

drop policy if exists "owner deletes empty draft proposals" on public.voting_proposals;
drop policy if exists "permitted staff delete proposals without votes" on public.voting_proposals;
create policy "permitted staff delete proposals without votes"
on public.voting_proposals for delete to authenticated
using (
  private.has_permission('proposals:delete:any')
  and not private.proposal_has_votes(voting_proposals.id)
);

drop policy if exists "staff and owner can inspect proposals" on public.voting_proposals;
create policy "staff can inspect permitted proposals"
on public.voting_proposals for select to authenticated
using (
  status in ('open','closed')
  or (created_by=(select auth.uid()) and (
      private.has_permission('proposals:read:own')
      or private.has_permission('proposals:update:own')
      or private.has_permission('proposals:activate')
    ))
  or private.has_permission('proposals:read:any')
  or private.has_permission('proposals:update:any')
  or private.has_permission('proposals:open')
  or private.has_permission('proposals:close')
  or private.has_permission('proposals:delete:any')
  or private.has_permission('proposals:publish')
  or private.has_permission('proposals:export')
  or (created_by=(select auth.uid()) and private.has_permission('proposals:images:delete:own'))
  or private.has_permission('proposals:images:delete:any')
  or private.has_permission('results:read')
  or private.has_permission('results:manage')
  or private.has_permission('results:export')
);

drop policy if exists "staff and owner can inspect options" on public.voting_options;
create policy "staff can inspect permitted options"
on public.voting_options for select to authenticated
using (
  exists(select 1 from public.voting_proposals p
    where p.id=voting_options.proposal_id
      and (p.status in ('open','closed')
        or (p.created_by=(select auth.uid()) and (
          private.has_permission('proposals:read:own')
          or private.has_permission('proposals:update:own')
          or private.has_permission('proposals:activate')
        ))
        or private.has_permission('proposals:read:any')
        or private.has_permission('proposals:update:any')
        or private.has_permission('proposals:open')
        or private.has_permission('proposals:close')
        or private.has_permission('proposals:delete:any')
        or private.has_permission('proposals:publish')
        or private.has_permission('proposals:export')
        or (p.created_by=(select auth.uid()) and private.has_permission('proposals:images:delete:own'))
        or private.has_permission('proposals:images:delete:any')
        or private.has_permission('results:read')
        or private.has_permission('results:manage')
        or private.has_permission('results:export')))
);

drop policy if exists "voters see only their own vote" on public.votes;
create policy "voters and permitted staff can inspect votes"
on public.votes for select to authenticated
using (
  user_id=(select auth.uid())
  or private.has_permission('voting:read')
  or private.has_permission('voting:review')
  or private.has_permission('voting:delete')
  or private.has_permission('voting:export')
);

drop policy if exists "owner deletes votes" on public.votes;
create policy "permitted staff can delete votes"
on public.votes for delete to authenticated
using (private.has_permission('voting:delete'));

drop policy if exists "only owner can read audit log" on public.admin_audit_log;
create policy "permitted staff can read audit log"
on public.admin_audit_log for select to authenticated
using (private.has_permission('audit:read') or private.has_permission('audit:export'));

drop policy if exists "owner and coowner read invites" on public.admin_invites;
drop policy if exists "permitted staff read invites" on public.admin_invites;
create policy "permitted staff read invites"
on public.admin_invites for select to authenticated
using (
  private.has_permission('invites:read')
  or private.has_permission('invites:manage')
  or private.has_permission('invites:cancel')
  or private.has_permission('roles:manage')
);

drop policy if exists "owner and coowner create admin invites" on public.admin_invites;
create policy "permitted staff create role invites"
on public.admin_invites for insert to authenticated
with check (
  created_by=(select auth.uid())
  and ((role='admin'::public.app_role and private.has_permission('invites:create:admin'))
    or (role='coowner'::public.app_role and private.has_permission('invites:create:coowner')))
);

drop policy if exists "owner deletes admin invites" on public.admin_invites;
create policy "permitted staff cancel unclaimed invites"
on public.admin_invites for delete to authenticated
using (claimed_at is null and private.has_permission('invites:cancel'));

drop policy if exists "owner manages admin invites" on public.admin_invites;
create policy "permitted staff manage invites"
on public.admin_invites for update to authenticated
using (private.has_permission('invites:manage') or private.has_any_role(array['owner']::public.app_role[]))
with check (private.has_permission('invites:manage') or private.has_any_role(array['owner']::public.app_role[]));

-- Storage objects: upload and cleanup are delegated independently.
drop policy if exists "Staff can upload proposal images" on storage.objects;
create policy "Permitted staff can upload proposal images"
on storage.objects for insert to authenticated
with check (
  bucket_id='proposal-images'
  and (storage.foldername(name))[1]='proposals'
  and (storage.foldername(name))[2]=(select auth.uid())::text
  and private.has_permission('proposals:images:upload')
);

drop policy if exists "Staff can delete proposal images in own folder" on storage.objects;
create policy "Permitted staff can delete proposal images"
on storage.objects for delete to authenticated
using (
  bucket_id='proposal-images'
  and (
    private.has_permission('proposals:images:delete:any')
    or ((storage.foldername(name))[1]='proposals'
      and (storage.foldername(name))[2]=(select auth.uid())::text
      and private.has_permission('proposals:images:delete:own'))
  )
);

-- Standalone image removal is independent from proposal editing.
create or replace function public.delete_proposal_image(p_proposal_id uuid)
returns text
language plpgsql security definer
set search_path=''
as $function$
declare v_proposal public.voting_proposals%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_proposal
  from public.voting_proposals
  where id=p_proposal_id
  for update;
  if v_proposal.id is null then raise exception 'Proposal not found.'; end if;
  if not (
    private.has_permission('proposals:images:delete:any')
    or (v_proposal.created_by=auth.uid() and private.has_permission('proposals:images:delete:own'))
  ) then
    raise exception 'Insufficient permission to remove this proposal image.';
  end if;
  if v_proposal.image_url is null then return null; end if;
  update public.voting_proposals
  set image_url=null,updated_at=now()
  where id=p_proposal_id;
  return v_proposal.image_url;
end;
$function$;
revoke all on function public.delete_proposal_image(uuid) from public,anon;
grant execute on function public.delete_proposal_image(uuid) to authenticated;

-- Owner retains exclusive access to this panel; no staff override can grant it.
comment on table private.staff_permission_overrides is
  'Per-account delegated permissions for Admin and Co-owner. Owner permissions are immutable and never stored here.';
commit;
