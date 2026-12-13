-- Restrict ballot submission to active participants whose current role is Student.
-- Prepared for the isolated P.P.S. Preview environment; do not apply to production
-- until the migration has passed the Preview contract and received explicit approval.

begin;

create or replace function private.can_cast_vote(
  target_proposal uuid,
  target_option uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select
    exists (
      select 1
      from public.user_roles ur
      where ur.user_id = auth.uid()
        and ur.role = 'student'
    )
    and exists (
      select 1
      from public.participants p
      where p.user_id = auth.uid()
        and p.is_active = true
    )
    and exists (
      select 1
      from public.voting_proposals p
      join public.voting_options o on o.proposal_id = p.id
      where p.id = target_proposal
        and o.id = target_option
        and p.status = 'open'
        and (p.starts_at is null or p.starts_at <= now())
        and (p.ends_at is null or p.ends_at > now())
    );
$function$;

revoke all on function private.can_cast_vote(uuid, uuid) from public, anon;
grant execute on function private.can_cast_vote(uuid, uuid) to authenticated;

commit;
