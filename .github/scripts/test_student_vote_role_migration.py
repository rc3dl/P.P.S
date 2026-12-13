#!/usr/bin/env python3
"""Static safety contract for the Student-only ballot authorization migration.

This is intentionally not presented as a substitute for executing the SQL
contract against an isolated Supabase Preview database.
"""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase/migrations/20261213161552_require_student_role_for_voting.sql"
SQL_CONTRACT = ROOT / "supabase/tests/20261212212500_profiles_proposals_contract.sql"


class StudentVoteRoleMigrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.migration = MIGRATION.read_text(encoding="utf-8")
        cls.contract = SQL_CONTRACT.read_text(encoding="utf-8")
        cls.sql = re.sub(r"--.*?$", "", cls.migration, flags=re.MULTILINE)

    def test_replaces_only_the_expected_function_signature(self):
        self.assertRegex(
            self.sql,
            r"create\s+or\s+replace\s+function\s+private\.can_cast_vote\s*\(\s*target_proposal\s+uuid\s*,\s*target_option\s+uuid\s*\)",
        )
        self.assertIn("returns boolean", self.sql.lower())

    def test_function_keeps_hardened_execution_context(self):
        lowered = self.sql.lower()
        self.assertRegex(lowered, r"language\s+sql")
        self.assertRegex(lowered, r"stable")
        self.assertRegex(lowered, r"security\s+definer")
        self.assertRegex(lowered, r"set\s+search_path\s*=\s*''")

    def test_requires_authenticated_student_role(self):
        self.assertRegex(
            self.sql,
            r"from\s+public\.user_roles\s+ur[\s\S]*?ur\.user_id\s*=\s*auth\.uid\(\)[\s\S]*?ur\.role\s*=\s*'student'",
        )

    def test_requires_active_participant_linked_to_same_user(self):
        self.assertRegex(
            self.sql,
            r"from\s+public\.participants\s+p[\s\S]*?p\.user_id\s*=\s*auth\.uid\(\)[\s\S]*?p\.is_active\s*=\s*true",
        )

    def test_requires_matching_open_proposal_and_option_window(self):
        lowered = self.sql.lower()
        for fragment in (
            "join public.voting_options o on o.proposal_id = p.id",
            "p.id = target_proposal",
            "o.id = target_option",
            "p.status = 'open'",
            "p.starts_at is null or p.starts_at <= now()",
            "p.ends_at is null or p.ends_at > now()",
        ):
            self.assertIn(fragment, lowered)

    def test_execution_is_revoked_from_public_and_anon_then_granted_to_authenticated(self):
        lowered = self.sql.lower()
        self.assertRegex(
            lowered,
            r"revoke\s+all\s+on\s+function\s+private\.can_cast_vote\s*\(uuid,\s*uuid\)\s+from\s+public,\s*anon",
        )
        self.assertRegex(
            lowered,
            r"grant\s+execute\s+on\s+function\s+private\.can_cast_vote\s*\(uuid,\s*uuid\)\s+to\s+authenticated",
        )

    def test_migration_does_not_mutate_application_rows_or_drop_objects(self):
        lowered = self.sql.lower()
        for forbidden in ("drop function", "drop table", "truncate ", "delete from", "insert into", "update public.", "alter table"):
            self.assertNotIn(forbidden, lowered)

    def test_database_contract_asserts_student_role_in_function_definition(self):
        self.assertIn(
            "position('ur.role = ''student''' in pg_get_functiondef('private.can_cast_vote(uuid,uuid)'::regprocedure))",
            self.contract,
        )

    def test_migration_explicitly_blocks_production_application_without_approval(self):
        self.assertIn("do not apply to production", self.migration.lower())
        self.assertIn("explicit approval", self.migration.lower())


if __name__ == "__main__":
    unittest.main(verbosity=2)
