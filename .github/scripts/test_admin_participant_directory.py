#!/usr/bin/env python3
"""Static safety contract for the caller-privilege P.P.S participant directory RPC."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase/migrations/20261213223500_participant_directory_group_name_sort.sql"
SQL_CONTRACT = ROOT / "supabase/tests/20261213180254_admin_participant_directory_contract.sql"


class ParticipantDirectoryRpcTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.migration = MIGRATION.read_text(encoding="utf-8")
        cls.sql = re.sub(r"--.*?$", "", cls.migration, flags=re.MULTILINE).lower()
        cls.contract = SQL_CONTRACT.read_text(encoding="utf-8").lower()

    def test_public_rpc_has_expected_signature_and_json_contract(self):
        self.assertRegex(
            self.sql,
            r"create\s+or\s+replace\s+function\s+public\.admin_list_participants\s*\(",
        )
        self.assertIn("returns jsonb", self.sql)
        for field in ("items", "total_count", "active_count", "inactive_count",
                      "active_user_ids", "group_counts", "available_academic_years",
                      "page", "page_size"):
            self.assertIn("'" + field + "'", self.sql)

    def test_rpc_uses_invoker_security_and_server_side_staff_check(self):
        self.assertIn("security invoker", self.sql)
        self.assertNotIn("security definer", self.sql)
        self.assertIn("auth.uid() is null", self.sql)
        self.assertIn("private.has_any_role(array['owner','coowner','admin']::public.app_role[])", self.sql)
        self.assertRegex(self.sql, r"set\s+search_path\s*=\s*''")
        self.assertNotIn("private.normalize_student_group", self.sql)
        self.assertIn("pg_catalog.regexp_match", self.sql)

    def test_rpc_uses_bounded_server_pagination_and_stable_sort(self):
        self.assertIn("v_page < 1 or v_page_size < 1 or v_page_size > 100", self.sql)
        self.assertIn("row_number() over", self.sql)
        self.assertIn("array_position", self.sql)
        self.assertIn("'ñ'", self.sql)
        self.assertIn("pg_catalog.strpos", self.sql)

    def test_group_sort_uses_normalized_name_as_secondary_key(self):
        ascending = "case when v_sort_by = 'group' and p_sort_ascending then sf.sort_name end asc nulls last"
        descending = "case when v_sort_by = 'group' and not p_sort_ascending then sf.sort_name end desc nulls last"
        group_ascending = "case when v_sort_by = 'group' and p_sort_ascending then pg_catalog.array_position"
        group_descending = "case when v_sort_by = 'group' and not p_sort_ascending then pg_catalog.array_position"
        self.assertIn(group_ascending, self.sql)
        self.assertIn(group_descending, self.sql)
        self.assertIn(ascending, self.sql)
        self.assertIn(descending, self.sql)
        self.assertLess(self.sql.index(group_ascending), self.sql.index(ascending))
        self.assertLess(self.sql.index(group_descending), self.sql.index(descending))
        self.assertLess(self.sql.index(ascending), self.sql.index("sf.id asc"))
        self.assertLess(self.sql.index(descending), self.sql.index("sf.id asc"))

    def test_rpc_has_combined_search_grade_group_and_status_filters(self):
        for token in ("v_search_key", "v_academic_year", "v_group", "v_status", "translate(lower"):
            self.assertIn(token, self.sql)

    def test_only_authenticated_staff_can_execute(self):
        self.assertRegex(
            self.sql,
            r"revoke\s+all\s+on\s+function\s+public\.admin_list_participants\s*\(text,\s*text,\s*text,\s*text,\s*text,\s*boolean,\s*integer,\s*integer\)\s+from\s+public,\s*anon",
        )
        self.assertRegex(
            self.sql,
            r"grant\s+execute\s+on\s+function\s+public\.admin_list_participants\s*\(text,\s*text,\s*text,\s*text,\s*text,\s*boolean,\s*integer,\s*integer\)\s+to\s+authenticated",
        )

    def test_migration_does_not_mutate_existing_application_rows(self):
        for forbidden in ("insert into public.participants", "update public.participants",
                          "delete from public.participants", "truncate public.participants"):
            self.assertNotIn(forbidden, self.sql)

    def test_sql_contract_is_read_only_and_checks_invoker_rls(self):
        self.assertIn("begin;", self.contract)
        self.assertIn("rollback;", self.contract)
        self.assertIn("has_function_privilege('anon'", self.contract)
        self.assertIn("has_function_privilege('authenticated'", self.contract)
        self.assertIn("security invoker", self.contract)
        self.assertIn("relrowsecurity", self.contract)
        self.assertIn("participants", self.contract)


if __name__ == "__main__":
    unittest.main(verbosity=2)
