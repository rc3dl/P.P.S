-- P.P.S least-privilege access for proposal and option tables.
-- Proposal creation, edits, review and status transitions must go through the
-- validated SECURITY DEFINER RPCs. Only result publication remains a direct
-- Owner-only column update, and it is valid only after the vote is closed.

begin;

-- Anonymous clients receive only fields used by the public proposals/results UI.
-- Authenticated clients can also inspect their own staff workflow rows, but
-- reviewed_by (an internal user id) is never exposed by the REST table API.
revoke all on table public.voting_proposals from public, anon, authenticated;

grant select (
  id, title, description, category, image_url,
  starts_at, ends_at, status, results_published, created_at
) on table public.voting_proposals to anon;

grant select (
  id, title, description, category, image_url,
  starts_at, ends_at, status, results_published,
  created_by, created_at, updated_at,
  submitted_at, reviewed_at, review_note
) on table public.voting_proposals to authenticated;

-- Atomic RPC creation and validated draft/review/status RPCs are the only
-- write paths, except Owner deletion of empty drafts and result publication.
grant delete on table public.voting_proposals to authenticated;
grant update (results_published) on table public.voting_proposals to authenticated;

drop policy if exists "staff can add proposals" on public.voting_proposals;

drop policy if exists "owner deletes proposals" on public.voting_proposals;
create policy "owner deletes empty draft proposals"
on public.voting_proposals
for delete
to authenticated
using (
  private.has_any_role(array['owner'::public.app_role])
  and status = 'draft'
  and not exists (
    select 1 from public.votes v
    where v.proposal_id = voting_proposals.id
  )
);

-- Options are created atomically with their proposal. The client only reads
-- option fields required to render choices; creator ids remain internal.
revoke all on table public.voting_options from public, anon, authenticated;

grant select (id, proposal_id, label, description, sort_order)
on table public.voting_options to anon, authenticated;

drop policy if exists "staff add options to own drafts" on public.voting_options;
drop policy if exists "owner updates options" on public.voting_options;
drop policy if exists "owner deletes options" on public.voting_options;

-- Prevent publication of results until the proposal is closed, even when an
-- Owner calls the REST update endpoint directly.
create or replace function private.guard_proposal_results_publication()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.results_published is true and new.status is distinct from 'closed' then
    raise exception 'Results can only be published after the voting process is closed.';
  end if;

  return new;
end;
$function$;

revoke all on function private.guard_proposal_results_publication() from public, anon, authenticated;

drop trigger if exists guard_proposal_results_publication on public.voting_proposals;
create trigger guard_proposal_results_publication
before insert or update of status, results_published
on public.voting_proposals
for each row
execute function private.guard_proposal_results_publication();

commit;
