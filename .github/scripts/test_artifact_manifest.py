#!/usr/bin/env python3
import importlib.util
import os
import tempfile
import unittest
from pathlib import Path

SPEC=importlib.util.spec_from_file_location("artifact_manifest",Path(__file__).with_name("artifact_manifest.py"))
manifest=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(manifest)

class ArtifactManifestTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.root=Path(self.temp.name)
        (self.root/"assets").mkdir()
        (self.root/"index.html").write_text("<main>P.P.S</main>",encoding="utf-8")
        (self.root/".nojekyll").write_bytes(b"")
        (self.root/"assets"/"app.js").write_text("console.log('ok')",encoding="utf-8")
        self.sha="a"*40
        manifest.create(self.root,self.sha,123456,9,1)
        self.manifest_sha=manifest.digest(self.root/manifest.MANIFEST)

    def tearDown(self):
        self.temp.cleanup()

    def test_exact_candidate_verifies(self):
        manifest.verify(self.root,self.sha,123456,1,self.manifest_sha)

    def test_tampered_file_is_rejected(self):
        (self.root/"assets"/"app.js").write_text("tampered",encoding="utf-8")
        with self.assertRaises(SystemExit):
            manifest.verify(self.root,self.sha,123456,1,self.manifest_sha)

    def test_wrong_sha_or_run_is_rejected(self):
        with self.assertRaises(SystemExit):
            manifest.verify(self.root,"b"*40,123456,1,self.manifest_sha)
        with self.assertRaises(SystemExit):
            manifest.verify(self.root,self.sha,999999,1,self.manifest_sha)

    def test_wrong_run_attempt_is_rejected(self):
        with self.assertRaises(SystemExit):
            manifest.verify(self.root,self.sha,123456,2,self.manifest_sha)

    def test_wrong_manifest_digest_is_rejected(self):
        with self.assertRaises(SystemExit):
            manifest.verify(self.root,self.sha,123456,1,"0"*64)

    def test_extra_file_is_rejected(self):
        (self.root/"unexpected.txt").write_text("extra",encoding="utf-8")
        with self.assertRaises(SystemExit):
            manifest.verify(self.root,self.sha,123456,1,self.manifest_sha)

    def test_missing_file_is_rejected(self):
        (self.root/"assets"/"app.js").unlink()
        with self.assertRaises(SystemExit):
            manifest.verify(self.root,self.sha,123456,1,self.manifest_sha)

    def test_path_traversal_in_manifest_is_rejected(self):
        import json
        target=self.root/manifest.MANIFEST
        data=json.loads(target.read_text(encoding="utf-8"))
        data["files"]["../outside.txt"]={"sha256":"0"*64,"bytes":0}
        target.write_text(json.dumps(data,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
        with self.assertRaises(SystemExit):
            manifest.verify(self.root,self.sha,123456,1,manifest.digest(target))

    def test_missing_hidden_file_is_rejected(self):
        (self.root/".nojekyll").unlink()
        with self.assertRaises(SystemExit):
            manifest.verify(self.root,self.sha,123456,1,self.manifest_sha)

    def test_symlink_in_candidate_is_rejected(self):
        outside=self.root.parent/"pps-manifest-outside.txt"
        outside.write_text("outside",encoding="utf-8")
        link=self.root/"assets"/"escape-link"
        try:
            os.symlink(outside,link)
        except (OSError,NotImplementedError):
            self.skipTest("symlinks are unavailable on this runner")
        with self.assertRaises(SystemExit):
            manifest.create(self.root,self.sha,123456,9,1)
        link.unlink()
        outside.unlink()

    def test_windows_path_traversal_in_manifest_is_rejected(self):
        import json
        target=self.root/manifest.MANIFEST
        data=json.loads(target.read_text(encoding="utf-8"))
        data["files"][r"..\\outside.txt"]={"sha256":"0"*64,"bytes":0}
        target.write_text(json.dumps(data,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
        with self.assertRaisesRegex(SystemExit,"unsafe path"):
            manifest.verify(self.root,self.sha,123456,1,manifest.digest(target))

    def test_unmanifested_extra_file_is_rejected(self):
        (self.root/"unexpected.txt").write_text("extra",encoding="utf-8")
        with self.assertRaises(SystemExit):
            manifest.verify(self.root,self.sha,123456,1,self.manifest_sha)

    def test_manifest_rejects_symlink_root_for_create_and_verify(self):
        alias = self.root / "candidate-alias"
        try:
            os.symlink(self.root, alias, target_is_directory=True)
        except (OSError, NotImplementedError):
            self.skipTest("symlinks are unavailable on this runner")
        with self.assertRaisesRegex(SystemExit,"symbolic link"):
            manifest.create(alias,self.sha,123456,9,1)
        with self.assertRaisesRegex(SystemExit,"symbolic link"):
            manifest.verify(alias,self.sha,123456,1,self.manifest_sha)

if __name__=="__main__":
    unittest.main(verbosity=2)


    def test_schema_two_binds_candidate_and_source_app_producers(self):
        source={
            "repository":"rc3dl/P.P.S","commit_sha":self.sha,"run_id":123456,
            "job_id":701,"job_name":"app-quality","run_attempt":1,
            "artifact_id":801,"artifact_name":"pps-app-dist-9-attempt-1",
            "artifact_digest":"sha256:"+"a"*64
        }
        manifest.create(self.root,self.sha,123456,9,2,producer_job_id=702,
                        producer_job_name="candidate-validation",suite="full",source_app_build=source,
                        generated_at="2026-12-12T18:00:00Z")
        manifest_sha=manifest.digest(self.root/manifest.MANIFEST)
        manifest.verify(self.root,self.sha,123456,2,manifest_sha,
                        producer_job_id=702,producer_job_name="candidate-validation",
                        suite="full",source_app_build=source,require_schema2=True)
        with self.assertRaisesRegex(SystemExit,"source app-quality artifact provenance mismatch"):
            manifest.verify(self.root,self.sha,123456,2,manifest_sha,
                            producer_job_id=702,producer_job_name="candidate-validation",
                            suite="full",source_app_build={**source,"run_attempt":2},require_schema2=True)

if __name__=="__main__":
    unittest.main(verbosity=2)
