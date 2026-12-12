import importlib.util
import hashlib
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

HERE=Path(__file__).parent
sys.path.insert(0,str(HERE))
spec=importlib.util.spec_from_file_location("verified_role_artifact",HERE/"download_verified_job_artifact.py")
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class VerifiedRoleArtifactTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix="pps-verified-role-")
        self.root=Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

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
