#!/usr/bin/env python3
"""Static safety contract for the Owner-only read-only vote dashboard summary RPC."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase/migrations/20261214183839_admin_vote_dashboard_summary_rpc.sql"
SQL_CONTRACT = ROOT / "supabase/tests/20261214000100_admin_vote_dashboard_summary_contract.sql"


class AdminVoteDashboardRpcTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.migration = MIGRATION.read_text(encoding="utf-8")
        cls.sql = re.sub(r"--.*?$", "", cls.migration, flags=re.MULTILINE).lower()
        cls.contract = SQL_CONTRACT.read_text(encoding="utf-8").lower()

    def test_rpc_is_read_only_stable_invoker_with_empty_search_path(self):
        self.assertIn("create or replace function public.admin_vote_dashboard_summary()", self.sql)
        self.assertIn("returns jsonb", self.sql)
        self.assertIn("stable", self.sql)
        self.assertIn("security invoker", self.sql)
        self.assertRegex(self.sql, r"set\s+search_path\s*=\s*''")
        self.assertNotIn("security definer", self.sql)
        for forbidden in (
            "insert into public.votes", "update public.votes", "delete from public.votes",
            "insert into public.vote_tallies", "update public.vote_tallies",
            "delete from public.vote_tallies", "truncate public.votes",
        ):
            self.assertNotIn(forbidden, self.sql)

    def test_rpc_checks_owner_role_before_returning_vote_data(self):
        role_check = "not private.has_any_role(array['owner']::public.app_role[])"
        self.assertIn("auth.uid() is null", self.sql)
        self.assertIn(role_check, self.sql)
        self.assertLess(self.sql.index(role_check), self.sql.index("select pg_catalog.jsonb_build_object"))

    def test_rpc_returns_exact_counts_and_compact_aggregates(self):
        for field in (
            "total_count", "pending_count", "approved_count", "rejected_count",
            "approved_user_ids", "weekly_approved", "approved_by_proposal",
        ):
            self.assertIn("'" + field + "'", self.sql)
        self.assertIn("from public.vote_tallies", self.sql)
        self.assertIn("select distinct v.user_id", self.sql)
        self.assertIn("where v.status = 'approved'", self.sql)

    def test_rpc_uses_the_institutional_timezone_for_weekly_buckets(self):
        self.assertIn("america/panama", self.sql)
        self.assertIn("v_week_start", self.sql)
        self.assertIn("at time zone 'america/panama'", self.sql)

    def test_only_authenticated_users_can_call_the_role_gated_rpc(self):
        self.assertRegex(
            self.sql,
            r"revoke\s+all\s+on\s+function\s+public\.admin_vote_dashboard_summary\(\)\s+from\s+public,\s*anon",
        )
        self.assertRegex(
            self.sql,
            r"grant\s+execute\s+on\s+function\s+public\.admin_vote_dashboard_summary\(\)\s+to\s+authenticated",
        )
        self.assertIn("has_function_privilege('anon'", self.contract)
        self.assertIn("has_function_privilege('authenticated'", self.contract)
        self.assertIn("v_security_definer", self.contract)
        self.assertIn("v_config", self.contract)
        self.assertIn("private.has_any_role", self.contract)


if __name__ == "__main__":
    unittest.main(verbosity=2)
