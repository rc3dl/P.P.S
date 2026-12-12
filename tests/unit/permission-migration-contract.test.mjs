import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationPath = new URL(
  "../../supabase/migrations/20261212190000_admin_proposals_profiles_permissions.sql",
  import.meta.url,
);
const migration = await readFile(migrationPath, "utf8");

test("migration defines lifecycle states and keeps historical published results public", () => {
  for (const state of ["draft", "pending_review", "open", "closed", "rejected"]) {
    assert.ok(migration.includes("'" + state + "'"), "missing state " + state);
  }
  assert.ok(migration.includes("results_published = true"));
  assert.ok(migration.includes("pps_proposals_read_ceiling_anon"));
});

test("participant updates enforce field limits, linked email consistency and audit changed fields", () => {
  for (const item of [
    "pps_guard_participant_update",
    "pps_participants_update_ceiling",
    "pps_participants_delete_ceiling",
    "pps_audit_changed_fields",
    "changed_fields",
    "before insert or update on public.participants",
    "Participant record identifiers are immutable.",
    "Only Owner or Co-owner may create an unlinked participant.",
    "Participant school email must be a valid email address.",
    "For a linked participant, change and verify the Auth email first;",
  ]) {
    assert.ok(migration.includes(item), "missing participant guard: " + item);
  }
});
test("verified registration can link only the matching unclaimed roster row", () => {
  for (const item of [
    "v_self_link boolean := false",
    "old.user_id is not null",
    "new.user_id is distinct from auth.uid()",
    "u.email_confirmed_at is not null",
    "old.email",
    "only link the account and fill empty name fields",
    "cannot overwrite an existing first name while claiming a roster row",
    "The authentication-to-participant link cannot be changed here",
  ]) {
    assert.ok(migration.includes(item), "missing safe roster-link guard: " + item);
  }
});

test("proposal creation and lifecycle changes use restricted RPCs", () => {
  for (const rpc of [
    "create_proposal_with_option",
    "submit_proposal_for_review",
    "review_proposal",
    "set_proposal_status",
  ]) {
    assert.ok(migration.includes("create or replace function public." + rpc), "missing RPC " + rpc);
  }
  for (const item of [
    "voting_options_one_per_proposal_uidx",
    "Only Owner may review proposals.",
    "p_image_path !~ ('^proposals/' || auth.uid()::text || '/[^/]+$')",
    "position('/storage/v1/object/public/proposal-images/' || p_image_path in p_image_url) = 0",
    "revoke all on function public.create_proposal_with_option",
    "grant execute on function public.create_proposal_with_option",
  ]) {
    assert.ok(migration.includes(item), "missing proposal guard: " + item);
  }
});

test("proposal image updates bind URL, object path and caller folder", () => {
  for (const item of [
    "new.image_path !~ '^proposals/[0-9a-fA-F-]{36}/[^/]+$'",
    "position('/storage/v1/object/public/proposal-images/' || new.image_path in new.image_url) = 0",
    "Admin and Co-owner may reference only images uploaded in their own proposal folder.",
  ]) {
    assert.ok(migration.includes(item), "missing image reference guard: " + item);
  }
});

test("direct clients cannot bypass the atomic proposal and ballot-option transaction", () => {
  for (const item of [
    "pps_proposals_atomic_insert_only",
    "pps_options_atomic_insert_only",
    "with check (false)",
    "create unique index if not exists user_roles_single_owner_uidx",
  ]) {
    assert.ok(migration.includes(item), "missing atomic write guard: " + item);
  }
});

test("only the invited email can claim an invitation without gaining role-edit access", () => {
  for (const item of [
    "pps_admin_invites_select_claimant",
    "auth.jwt() ->> 'email'",
    "claimed_by = auth.uid()",
    "u.email_confirmed_at is not null",
    "coalesce(v_email_confirmed, false)",
    "Only Owner may edit or revoke administrative invitations.",
  ]) {
    assert.ok(migration.includes(item), "missing invitation guard: " + item);
  }
});
test("Storage policies validate proposal image uploads without blocking other buckets", () => {
  for (const item of [
    "bucket_id = 'proposal-images'",
    "storage.foldername(name)",
    "image/jpeg",
    "image/png",
    "image/webp",
    "5242880",
    "name ~ ('^proposals/'",
    "pps_proposal_images_anon_insert_deny",
    "pps_proposal_images_anon_update_deny",
    "pps_proposal_images_anon_delete_deny",
    "bucket_id <> 'proposal-images'",
  ]) {
    assert.ok(migration.includes(item), "missing Storage condition: " + item);
  }
});

test("migration fails closed when the existing schema, roles or invitations are incompatible", () => {
  for (const item of [
    "storage.buckets where id = 'proposal-images'",
    "column_name = 'metadata'",
    "table_name = 'user_roles'",
    "table_name = 'admin_invites'",
    "unknown role",
    "unsupported or Owner invitation",
    "exactly one existing Owner role is required",
    "Invalid platform role.",
  ]) {
    assert.ok(migration.includes(item), "missing migration preflight: " + item);
  }
});

test("migration has one complete transaction and no duplicated SQL definitions", () => {
  assert.equal((migration.match(/^\s*commit;\s*$/gm) || []).length, 1);
  assert.equal((migration.match(/create or replace function public\.create_proposal_with_option/g) || []).length, 1);
  assert.equal((migration.match(/create or replace function public\.submit_proposal_for_review/g) || []).length, 1);
  assert.equal((migration.match(/create or replace function public\.review_proposal/g) || []).length, 1);
  assert.equal((migration.match(/create or replace function public\.set_proposal_status/g) || []).length, 1);
  assert.equal((migration.match(/as \$function\$/g) || []).length, (migration.match(/^\$function\$;\s*$/gm) || []).length);
  assert.equal((migration.match(/-- Participants:/g) || []).length, 1);
  assert.equal((migration.match(/-- Private audit log:/g) || []).length, 1);
  assert.ok(migration.trimEnd().endsWith("commit;"));
});

test("role escalation and broad policy bypass are not introduced", () => {
  for (const item of [
    "pps_guard_owner_role",
    "before insert or update or delete on public.user_roles",
    "The official Owner role cannot be deleted.",
    "pps_options_update_ceiling",
    "pps_options_delete_ceiling",
    "pps_guard_admin_invite",
    "as restrictive",
  ]) {
    assert.ok(migration.includes(item), "missing role boundary: " + item);
  }
  assert.doesNotMatch(migration, /\b(drop\s+table|truncate\s+table)\b/i);
});
