import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationPath = new URL(
  "../../supabase/migrations/20261212190000_admin_proposals_profiles_permissions.sql",
  import.meta.url,
);
const migration = await readFile(migrationPath, "utf8");

test("migration defines a review lifecycle without removing historical public results", () => {
  for (const state of ["draft", "pending_review", "open", "closed", "rejected"]) {
    assert.match(migration, new RegExp("'" + state + "'"));
  }
  assert.match(migration, /results_published\s*=\s*true/);
  assert.match(migration, /pps_proposals_read_ceiling_anon/);
});

test("participant updates have database-side field guards and audit evidence", () => {
  assert.match(migration, /pps_guard_participant_update/);
  assert.match(migration, /pps_participants_update_ceiling/);
  assert.match(migration, /pps_participants_delete_ceiling/);
  assert.match(migration, /pps_audit_changed_fields/);
  assert.match(migration, /changed_fields/);
  assert.match(migration, /before insert or update on public\.participants/);
  assert.match(migration, /Participant record identifiers are immutable/);
  assert.match(migration, /Only Owner or Co-owner may create an unlinked participant/);
});

test("verified registration can link only the matching unclaimed roster row", () => {
  assert.match(migration, /v_self_link boolean := false/);
  assert.match(migration, /old\.user_id is not null/);
  assert.match(migration, /new\.user_id is distinct from auth\.uid\(\)/);
  assert.match(migration, /u\.email_confirmed_at is not null/);
  assert.match(migration, /old\.email/);
  assert.match(migration, /only link the account and fill empty name fields/);
  assert.match(migration, /cannot overwrite an existing first name while claiming a roster row/);
  assert.match(migration, /The authentication-to-participant link cannot be changed here/);
});

test("proposal creation and state changes use restricted RPCs", () => {
  for (const rpc of [
    "create_proposal_with_option",
    "submit_proposal_for_review",
    "review_proposal",
    "set_proposal_status",
  ]) {
    assert.match(migration, new RegExp("function public\\." + rpc + "\\b"));
  }
  assert.match(migration, /voting_options_one_per_proposal_uidx/);
  assert.match(migration, /Only Owner may review proposals/);
  assert.ok(migration.includes("p_image_path !~ ('^proposals/"));
  assert.match(migration, /return v_proposal;\s*end;\s*\$function\$;/);
  assert.match(migration, /revoke all on function public\.create_proposal_with_option[^;]+from public, anon;/);
  assert.match(migration, /grant execute on function public\.create_proposal_with_option[^;]+to authenticated;/);
});

test("proposal image URLs are bound to the authenticated Storage object", () => {
  assert.match(migration, /new\.image_path !~ '\^proposals\/[0-9a-fA-F-]{36}\/\[\^\/\]\+'\s*or position\('\/storage\/v1\/object\/public\/proposal-images\/' \|\| new\.image_path in new\.image_url\) = 0/);
  assert.match(migration, /p_image_path !~ \('\^proposals\/' \|\| auth\.uid\(\)::text \|\| '\/\[\^\/\]\+\
  assert.match(migration, /pps_proposals_atomic_insert_only/);
  assert.match(migration, /pps_options_atomic_insert_only/);
  assert.match(migration, /with check \(false\)/);
  assert.match(migration, /create unique index if not exists user_roles_single_owner_uidx/);
});

test("only the invited email can claim an invitation without gaining role-edit access", () => {
  assert.match(migration, /pps_admin_invites_select_claimant/);
  assert.match(migration, /auth\.jwt\(\) ->> 'email'/);
  assert.match(migration, /claimed_by = auth\.uid\(\)/);
  assert.match(migration, /Only Owner may edit or revoke administrative invitations/);
});

test("Storage writes are restricted to validated proposal images in the caller's folder", () => {
  assert.match(migration, /bucket_id = 'proposal-images'/);
  assert.match(migration, /storage\.foldername\(name\)/);
  assert.match(migration, /image\/jpeg/);
  assert.match(migration, /image\/png/);
  assert.match(migration, /image\/webp/);
  assert.match(migration, /5242880/);
  assert.ok(migration.includes("name ~ ('^proposals/"));
  assert.match(migration, /proposal_images_anon_insert_deny/);
  assert.match(migration, /proposal_images_anon_update_deny/);
  assert.match(migration, /proposal_images_anon_delete_deny/);
  assert.match(migration, /pps_proposal_images_update_ceiling[\s\S]*?using \(bucket_id <> 'proposal-images'\)[\s\S]*?with check \(bucket_id <> 'proposal-images'\)/);
  assert.match(migration, /pps_proposal_images_insert_ceiling[\s\S]*?bucket_id <> 'proposal-images'/);
  assert.match(migration, /pps_proposal_images_delete_ceiling[\s\S]*?bucket_id <> 'proposal-images'/);
  assert.match(migration, /pps_proposal_images_anon_insert_deny[\s\S]*?with check \(bucket_id <> 'proposal-images'\)/);
  assert.match(migration, /pps_proposal_images_anon_update_deny[\s\S]*?using \(bucket_id <> 'proposal-images'\)[\s\S]*?with check \(bucket_id <> 'proposal-images'\)/);
  assert.match(migration, /pps_proposal_images_anon_delete_deny[\s\S]*?using \(bucket_id <> 'proposal-images'\)/);
});

test("migration fails closed when required schema or existing roles are incompatible", () => {
  assert.match(migration, /storage\.buckets where id = 'proposal-images'/);
  assert.match(migration, /table_name = 'objects'[\s\S]*?column_name = 'metadata'/);
  assert.match(migration, /table_name = 'user_roles'[\s\S]*?column_name in \('user_id','role'\)/);
  assert.match(migration, /table_name = 'admin_invites'[\s\S]*?claimed_at/);
  assert.match(migration, /unknown role/);
  assert.match(migration, /unsupported or Owner invitation/);
  assert.match(migration, /Invalid platform role/);
});

test("role escalation and broad policy bypass are not introduced", () => {
  assert.match(migration, /pps_guard_owner_role/);
  assert.match(migration, /before insert or update or delete on public\.user_roles/);
  assert.match(migration, /The official Owner role cannot be deleted/);
  assert.match(migration, /pps_options_update_ceiling/);
  assert.match(migration, /pps_options_delete_ceiling/);
  assert.match(migration, /pps_guard_admin_invite/);
  assert.match(migration, /AS RESTRICTIVE/i);
  assert.doesNotMatch(migration, /\b(drop\s+table|truncate\s+table)\b/i);
});
\)/);
  assert.match(migration, /position\('\/storage\/v1\/object\/public\/proposal-images\/' \|\| p_image_path in p_image_url\) = 0/);
  assert.match(migration, /Admin and Co-owner may reference only images uploaded in their own proposal folder/);
});

test("migration file has one complete transaction and no duplicated RPC body", () => {
  assert.equal((migration.match(/^\s*commit;\s*$/gm) || []).length, 1);
  assert.equal((migration.match(/create or replace function public\.create_proposal_with_option/g) || []).length, 1);
  assert.equal((migration.match(/create or replace function public\.submit_proposal_for_review/g) || []).length, 1);
  assert.equal((migration.match(/as \$function\$/g) || []).length, (migration.match(/^\$function\$;\s*$/gm) || []).length);
  assert.equal((migration.match(/-- Participants:/g) || []).length, 1);
  assert.ok(migration.trimEnd().endsWith("commit;"));
});

test("direct clients cannot bypass the atomic proposal/option transaction", () => {
  assert.match(migration, /pps_proposals_atomic_insert_only/);
  assert.match(migration, /pps_options_atomic_insert_only/);
  assert.match(migration, /with check \(false\)/);
  assert.match(migration, /create unique index if not exists user_roles_single_owner_uidx/);
});

test("only the invited email can claim an invitation without gaining role-edit access", () => {
  assert.match(migration, /pps_admin_invites_select_claimant/);
  assert.match(migration, /auth\.jwt\(\) ->> 'email'/);
  assert.match(migration, /claimed_by = auth\.uid\(\)/);
  assert.match(migration, /Only Owner may edit or revoke administrative invitations/);
});

test("Storage writes are restricted to validated proposal images in the caller's folder", () => {
  assert.match(migration, /bucket_id = 'proposal-images'/);
  assert.match(migration, /storage\.foldername\(name\)/);
  assert.match(migration, /image\/jpeg/);
  assert.match(migration, /image\/png/);
  assert.match(migration, /image\/webp/);
  assert.match(migration, /5242880/);
  assert.ok(migration.includes("name ~ ('^proposals/"));
  assert.match(migration, /proposal_images_anon_insert_deny/);
  assert.match(migration, /proposal_images_anon_update_deny/);
  assert.match(migration, /proposal_images_anon_delete_deny/);
  assert.match(migration, /pps_proposal_images_update_ceiling[\s\S]*?using \(bucket_id <> 'proposal-images'\)[\s\S]*?with check \(bucket_id <> 'proposal-images'\)/);
  assert.match(migration, /pps_proposal_images_insert_ceiling[\s\S]*?bucket_id <> 'proposal-images'/);
  assert.match(migration, /pps_proposal_images_delete_ceiling[\s\S]*?bucket_id <> 'proposal-images'/);
  assert.match(migration, /pps_proposal_images_anon_insert_deny[\s\S]*?with check \(bucket_id <> 'proposal-images'\)/);
  assert.match(migration, /pps_proposal_images_anon_update_deny[\s\S]*?using \(bucket_id <> 'proposal-images'\)[\s\S]*?with check \(bucket_id <> 'proposal-images'\)/);
  assert.match(migration, /pps_proposal_images_anon_delete_deny[\s\S]*?using \(bucket_id <> 'proposal-images'\)/);
});

test("migration fails closed when required schema or existing roles are incompatible", () => {
  assert.match(migration, /storage\.buckets where id = 'proposal-images'/);
  assert.match(migration, /table_name = 'objects'[\s\S]*?column_name = 'metadata'/);
  assert.match(migration, /table_name = 'user_roles'[\s\S]*?column_name in \('user_id','role'\)/);
  assert.match(migration, /table_name = 'admin_invites'[\s\S]*?claimed_at/);
  assert.match(migration, /unknown role/);
  assert.match(migration, /unsupported or Owner invitation/);
  assert.match(migration, /Invalid platform role/);
});

test("role escalation and broad policy bypass are not introduced", () => {
  assert.match(migration, /pps_guard_owner_role/);
  assert.match(migration, /before insert or update or delete on public\.user_roles/);
  assert.match(migration, /The official Owner role cannot be deleted/);
  assert.match(migration, /pps_options_update_ceiling/);
  assert.match(migration, /pps_options_delete_ceiling/);
  assert.match(migration, /pps_guard_admin_invite/);
  assert.match(migration, /AS RESTRICTIVE/i);
  assert.doesNotMatch(migration, /\b(drop\s+table|truncate\s+table)\b/i);
});
