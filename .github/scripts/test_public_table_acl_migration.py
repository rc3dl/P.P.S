#!/usr/bin/env python3
"""Static safety contract for the P.P.S public-table ACL hardening migration.

Passing this test validates migration source only. The paired SQL contract must
still run against an isolated P.P.S Preview database before the migration can
be considered runtime-verified.
"""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase/migrations/20261213005200_revoke_excess_public_table_privileges.sql"
SQL_CONTRACT = ROOT / "supabase/tests/20261213005200_public_table_acl_contract.sql"


class PublicTableAclMigrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.migration = MIGRATION.read_text(encoding="utf-8")
        cls.contract = SQL_CONTRACT.read_text(encoding="utf-8")
        cls.sql = re.sub(r"--.*?$", "", cls.migration, flags=re.MULTILINE).lower()
        cls.contract_sql = re.sub(r"--.*?$", "", cls.contract, flags=re.MULTILINE).lower()

    def test_revokes_only_the_four_unused_administrative_table_privileges(self):
        for privilege in ("truncate", "references", "trigger", "maintain"):
            self.assertIn(privilege, self.sql)
        self.assertRegex(
            self.sql,
            r"revoke\s+truncate,\s*references,\s*trigger,\s*maintain\s+on\s+table\s+%i\.%i\s+from\s+anon,\s*authenticated",
        )

    def test_existing_table_scope_is_limited_to_public_base_and_partitioned_tables(self):
        self.assertIn("n.nspname = 'public'", self.sql)
        self.assertIn("c.relkind in ('r', 'p')", self.sql)
        self.assertIn("pg_catalog.pg_class", self.sql)
        self.assertIn("pg_catalog.pg_namespace", self.sql)

    def test_future_table_defaults_are_hardened_for_the_actual_migration_owner(self):
        self.assertRegex(
            self.sql,
            r"alter\s+default\s+privileges\s+for\s+role\s+postgres\s+in\s+schema\s+public\s+revoke\s+truncate,\s*references,\s*trigger,\s*maintain\s+on\s+tables\s+from\s+anon,\s*authenticated",
        )

    def test_migration_is_transactional_and_does_not_change_application_data(self):
        self.assertIn("begin;", self.sql)
        self.assertIn("commit;", self.sql)
        for forbidden in ("grant ", "drop table", "drop policy", "truncate table", "delete from", "insert into", "update public."):
            self.assertNotIn(forbidden, self.sql)

    def test_preview_contract_checks_existing_and_default_privileges(self):
        self.assertIn("has_table_privilege", self.contract_sql)
        self.assertIn("pg_default_acl", self.contract_sql)
        self.assertIn("aclexplode", self.contract_sql)
        self.assertIn("'postgres'::regrole", self.contract_sql)
        for privilege in ("truncate", "references", "trigger", "maintain"):
            self.assertIn(privilege.upper(), self.contract.upper())
        self.assertIn("rollback;", self.contract_sql)
        self.assertIn("isolated p.p.s preview", self.contract.lower())


if __name__ == "__main__":
    unittest.main(verbosity=2)
