import importlib.util
import hashlib
import sys
import tempfile
import unittest
import urllib.error
import zipfile
from email.message import Message
from pathlib import Path
from unittest.mock import patch

HERE=Path(__file__).parent
sys.path.insert(0,str(HERE))
spec=importlib.util.spec_from_file_location("verified_role_artifact",HERE/"download_verified_job_artifact.py")
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
candidate_spec=importlib.util.spec_from_file_location("uploaded_candidate",HERE/"verify_uploaded_candidate.py")
uploaded=importlib.util.module_from_spec(candidate_spec)
candidate_spec.loader.exec_module(uploaded)

class VerifiedRoleArtifactTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix="pps-verified-role-")
        self.root=Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def test_candidate_download_retries_transient_404_then_succeeds(self):
        target=self.root/"candidate.zip"
        calls=[]
        def fake_download(url,token,path,timeout):
            calls.append(url)
            if len(calls)<3:
                raise urllib.error.HTTPError(url,404,"Not Found",Message(),None)
            Path(path).write_bytes(b"verified-archive")
        with patch.object(uploaded,"download_artifact_to",side_effect=fake_download):
            with patch.object(uploaded.time,"sleep") as sleep:
                uploaded.download("https://api.github.com/repos/example/repo/actions/artifacts/7/zip",
                                  "fixture-token",target,attempts=3,delay=0.5)
        self.assertEqual(len(calls),3)
        self.assertEqual(target.read_bytes(),b"verified-archive")
        self.assertEqual(sleep.call_count,2)
        sleep.assert_called_with(0.5)

    def test_candidate_download_does_not_retry_non_404_errors(self):
        target=self.root/"candidate.zip"
        failure=urllib.error.HTTPError(
            "https://api.github.com/repos/example/repo/actions/artifacts/7/zip",
            403,"Forbidden",Message(),None
        )
        with patch.object(uploaded,"download_artifact_to",side_effect=failure) as download:
            with patch.object(uploaded.time,"sleep") as sleep:
                with self.assertRaises(urllib.error.HTTPError):
                    uploaded.download("https://api.github.com/repos/example/repo/actions/artifacts/7/zip",
                                      "fixture-token",target,attempts=5,delay=0.1)
        download.assert_called_once()
        sleep.assert_not_called()

    def test_rejects_unsafe_archive_paths(self):
        for value in ("../outside","/absolute","C:/absolute","C:relative","C:\\\\absolute","folder\\\\escape","folder/../outside",""):
            with self.subTest(value=value),self.assertRaises(ValueError):
                module.safe_path(value)
        self.assertEqual(module.safe_path("dist/index.html").as_posix(),"dist/index.html")

    def test_rejects_duplicate_zip_members(self):
        archive=self.root/"duplicate.zip"
        with zipfile.ZipFile(archive,"w") as bundle:
            bundle.writestr("dist/index.html","a")
            bundle.writestr("dist/index.html","b")
        with self.assertRaisesRegex(ValueError,"duplicate ZIP member"):
            module.extract(archive,self.root/"extracted")

    def test_rejects_symlink_and_traversal_zip_members(self):
        link_archive=self.root/"link.zip"
        info=zipfile.ZipInfo("dist/link")
        info.create_system=3
        info.external_attr=(0o120777<<16)
        with zipfile.ZipFile(link_archive,"w") as bundle:
            bundle.writestr(info,"../../outside")
        with self.assertRaisesRegex(ValueError,"symlink"):
            module.extract(link_archive,self.root/"link-out")
        traversal=self.root/"traversal.zip"
        with zipfile.ZipFile(traversal,"w") as bundle:
            bundle.writestr("../outside","unsafe")
        with self.assertRaisesRegex(ValueError,"path traversal"):
            module.extract(traversal,self.root/"traversal-out")

    def test_role_artifact_inventory_detects_tampering_and_extra_files(self):
        content=self.root/"content"
        content.mkdir()
        (content/"index.html").write_text("exact",encoding="utf-8")
        provenance={"files":[{"path":"index.html","bytes":5,"sha256":hashlib.sha256(b"exact").hexdigest()}]}
        module.verify_inventory(content,provenance)
        (content/"index.html").write_text("tampered",encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"content hash mismatch"):
            module.verify_inventory(content,provenance)
        (content/"index.html").write_text("exact",encoding="utf-8")
        (content/"extra.txt").write_text("extra",encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"inventory mismatch"):
            module.verify_inventory(content,provenance)

    def test_role_artifact_inventory_rejects_symlinks(self):
        content=self.root/"content"
        content.mkdir()
        target=self.root/"target"
        target.write_text("value",encoding="utf-8")
        try:
            (content/"link").symlink_to(target)
        except (OSError,NotImplementedError):
            self.skipTest("symlink creation is unavailable on this runner")
        with self.assertRaisesRegex(ValueError,"symbolic link"):
            module.verify_inventory(content,{"files":[]})

if __name__=="__main__":
    unittest.main(verbosity=2)
