-- P.P.S migration contract checks.
-- Run only against an isolated P.P.S Preview branch after applying the migration.

begin;

do $test$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'participants'
      and column_name = 'academic_year'
  ) then
    raise exception 'participants.academic_year is missing';
  end if;

  if (
    select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'voting_proposals'
      and column_name in ('submitted_at','reviewed_at','reviewed_by','review_note')
  ) <> 4 then
    raise exception 'Proposal review metadata columns are incomplete';
  end if;

  if to_regprocedure('public.update_own_student_profile(text,text,text,text,text)') is null
     or to_regprocedure('public.update_participant_profile(uuid,text,text,text,text,text,text,boolean)') is null
     or to_regprocedure('public.create_proposal_with_option(text,text,text,text,timestamptz,timestamptz,text)') is null
     or to_regprocedure('public.update_proposal_draft(uuid,text,text,text,text,timestamptz,timestamptz)') is null
     or to_regprocedure('public.submit_proposal_for_review(uuid)') is null
     or to_regprocedure('public.review_proposal(uuid,text,text)') is null
     or to_regprocedure('public.set_proposal_status(uuid,text)') is null then
    raise exception 'One or more required P.P.S RPC functions are missing';
  end if;

  if has_function_privilege('anon', 'public.update_participant_profile(uuid,text,text,text,text,text,text,boolean)', 'EXECUTE')
     or has_function_privilege('anon', 'public.review_proposal(uuid,text,text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.set_proposal_status(uuid,text)', 'EXECUTE') then
    raise exception 'Anonymous users must not execute staff or Owner RPC functions';
  end if;

  if not has_function_privilege('authenticated', 'public.update_own_student_profile(text,text,text,text,text)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.update_participant_profile(uuid,text,text,text,text,text,text,boolean)', 'EXECUTE') then
    raise exception 'Authenticated role is missing required RPC grants';
  end if;

  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'user_roles_single_institutional_admin_idx'
  ) or not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'admin_invites_single_pending_admin_idx'
  ) then
    raise exception 'Single institutional Admin indexes are missing';
  end if;

  if has_schema_privilege('anon', 'private', 'USAGE')
     or has_function_privilege('anon', 'private.has_any_role(public.app_role[])', 'EXECUTE')
     or has_function_privilege('authenticated', 'private.audit_row_change()', 'EXECUTE') then
    raise exception 'Private schema or trigger helper execution is too broadly granted';
  end if;

  if has_column_privilege('anon', 'public.voting_proposals', 'review_note', 'SELECT')
     or has_column_privilege('anon', 'public.voting_proposals', 'reviewed_by', 'SELECT')
     or has_column_privilege('authenticated', 'public.voting_proposals', 'reviewed_by', 'SELECT') then
    raise exception 'Private proposal review metadata is exposed through table grants';
  end if;

  if has_table_privilege('authenticated', 'public.voting_proposals', 'INSERT')
     or has_table_privilege('authenticated', 'public.voting_options', 'INSERT')
     or has_column_privilege('authenticated', 'public.voting_proposals', 'status', 'UPDATE')
     or has_column_privilege('authenticated', 'public.voting_proposals', 'review_note', 'UPDATE')
     or not has_column_privilege('authenticated', 'public.voting_proposals', 'results_published', 'UPDATE') then
    raise exception 'Proposal/option writes must use the guarded lifecycle RPCs';
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.voting_proposals'::regclass
      and conname = 'voting_proposals_public_states_have_no_review_note'
      and convalidated
  ) or not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.voting_proposals'::regclass
      and tgname = 'guard_proposal_results_publication'
      and not tgisinternal
  ) then
    raise exception 'Public proposal review-note and results-publication guards are missing';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Staff can delete proposal images in own folder'
      and cmd = 'DELETE'
      and roles @> array['authenticated']::name[]
  ) then
    raise exception 'Staff-owned proposal image cleanup policy is missing';
  end if;

  if position('ur.role = ''student''' in pg_get_functiondef('private.can_cast_vote(uuid,uuid)'::regprocedure)) = 0 then
    raise exception 'Vote authorization must explicitly require the student role';
  end if;

  if has_table_privilege('anon', 'public.registration_requests', 'SELECT')
     or has_table_privilege('authenticated', 'public.registration_requests', 'SELECT')
     or has_table_privilege('authenticated', 'public.registration_requests', 'INSERT') then
    raise exception 'Archived registration request records must remain inaccessible through the Data API';
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.voting_proposals'::regclass
      and conname = 'voting_proposals_status_check'
  ) then
    raise exception 'Proposal lifecycle status constraint is missing';
  end if;
end;
$test$;

rollback;
