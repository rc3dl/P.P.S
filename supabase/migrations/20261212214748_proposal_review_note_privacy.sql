-- Keep Owner feedback private throughout the proposal lifecycle and index its
-- reviewer foreign key for efficient joins and auth-user deletion checks.

begin;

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
      review_note = case
        when v_decision in ('rejected','changes_requested') then v_note
        else null
      end,
      updated_at = now()
  where id = p_proposal_id
  returning * into v_proposal;

  return v_proposal;
end;
$function$;

revoke all on function private.review_proposal_impl(uuid, text, text) from public, anon, authenticated;
grant execute on function private.review_proposal_impl(uuid, text, text) to authenticated;

do $migration$
begin
  if exists (
    select 1 from public.voting_proposals
    where status in ('approved','open','closed') and review_note is not null
  ) then
    raise exception 'Public proposal states contain private review notes; resolve them before applying this migration.';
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
end;
$migration$;

alter table public.voting_proposals
  validate constraint voting_proposals_public_states_have_no_review_note;

comment on column public.voting_proposals.review_note is
  'Private Owner review feedback visible only to the Owner and proposal author; public states must keep it null.';

create index if not exists voting_proposals_reviewed_by_idx
  on public.voting_proposals(reviewed_by);

commit;
