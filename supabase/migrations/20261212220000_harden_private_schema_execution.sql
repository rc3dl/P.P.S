-- P.P.S hardening: keep internal helpers inaccessible to anonymous API callers.
-- Public users only need published proposal/option rows. Authenticated role checks
-- remain available to authenticated RLS policies; trigger helpers are never RPC APIs.

begin;

-- Split public read access from authenticated owner/author access so anonymous
-- requests never need to execute a private authorization helper.
drop policy if exists "published proposals are public" on public.voting_proposals;

create policy "published proposals are public"
on public.voting_proposals
for select
to anon
using (status = any (array['open'::text, 'closed'::text]));

create policy "staff and owner can inspect proposals"
on public.voting_proposals
for select
to authenticated
using (
  status = any (array['open'::text, 'closed'::text])
  or created_by = (select auth.uid())
  or private.has_any_role(array['owner'::public.app_role])
);

drop policy if exists "published options are visible" on public.voting_options;

create policy "published options are public"
on public.voting_options
for select
to anon
using (
  exists (
    select 1
    from public.voting_proposals p
    where p.id = voting_options.proposal_id
      and p.status = any (array['open'::text, 'closed'::text])
  )
);

create policy "staff and owner can inspect options"
on public.voting_options
for select
to authenticated
using (
  exists (
    select 1
    from public.voting_proposals p
    where p.id = voting_options.proposal_id
      and p.status = any (array['open'::text, 'closed'::text])
  )
  or exists (
    select 1
    from public.voting_proposals p
    where p.id = voting_options.proposal_id
      and p.created_by = (select auth.uid())
  )
  or private.has_any_role(array['owner'::public.app_role])
);

-- The private schema is used internally by RLS and SECURITY DEFINER wrappers,
-- never by anonymous API clients.
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

revoke all on function private.has_any_role(public.app_role[]) from public, anon;
grant execute on function private.has_any_role(public.app_role[]) to authenticated;

-- Trigger entry points must not be callable as ordinary RPC functions.
revoke all on function private.audit_row_change() from public, anon, authenticated;
revoke all on function private.link_participant_to_auth_user() from public, anon, authenticated;
revoke all on function private.seed_zero_vote_tally() from public, anon, authenticated;

commit;
