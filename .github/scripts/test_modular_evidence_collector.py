import importlib.util
import io
import os
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

HERE=Path(__file__).parent
sys.path.insert(0,str(HERE))
spec=importlib.util.spec_from_file_location("modular_collector",HERE/"collect-modular-evidence.py")
collector=importlib.util.module_from_spec(spec)
spec.loader.exec_module(collector)

class ModularCollectorTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix="pps-modular-collector-")
        self.root=Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def test_safe_zip_path_rejects_traversal_windows_and_absolute_names(self):
        for name in ("../escape","/absolute","C:/escape","folder\\\\escape","folder/../escape",""):
            with self.subTest(name=name),self.assertRaises(ValueError):
                collector.safe_zip_path(name)
        self.assertEqual(collector.safe_zip_path("folder/report.json").as_posix(),"folder/report.json")

    def test_extract_zip_rejects_duplicate_members(self):
        source=self.root/"duplicate.zip"
        with zipfile.ZipFile(source,"w") as archive:
            archive.writestr("reports/one.txt","a")
            archive.writestr("reports/one.txt","b")
        destination=self.root/"out"
        with self.assertRaisesRegex(ValueError,"duplicate ZIP"):
            collector.extract_verified_zip(source,destination)

    def test_extract_zip_rejects_symlinks(self):
        source=self.root/"symlink.zip"
        info=zipfile.ZipInfo("reports/link")
        info.create_system=3
        info.external_attr=(0o120777<<16)
        with zipfile.ZipFile(source,"w") as archive:
            archive.writestr(info,"../../outside")
        with self.assertRaisesRegex(ValueError,"symlink"):
            collector.extract_verified_zip(source,self.root/"out")

    def test_extract_zip_rejects_traversal(self):
        source=self.root/"traversal.zip"
        with zipfile.ZipFile(source,"w") as archive:
            archive.writestr("../escape.txt","x")
        with self.assertRaisesRegex(ValueError,"traversal"):
            collector.extract_verified_zip(source,self.root/"out")

    def test_extract_and_verify_inventory_detects_tampering(self):
        source=self.root/"clean.zip"
        with zipfile.ZipFile(source,"w") as archive:
            archive.writestr("report.json","clean")
        out=self.root/"extract"
        collector.extract_verified_zip(source,out)
        expected={"files":[{"path":"report.json","bytes":5,
                            "sha256":__import__("hashlib").sha256(b"clean").hexdigest()}]}
        verified=collector.verify_file_inventory(out,expected)
        self.assertEqual(verified["report.json"]["bytes"],5)
        (out/"report.json").write_text("altered",encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"file set mismatch|content hash"):
            collector.verify_file_inventory(out,expected)

    def test_verify_file_inventory_rejects_extra_files_and_symlinks(self):
        out=self.root/"manual"
        out.mkdir()
        (out/"expected.txt").write_text("x",encoding="utf-8")
        expected={"files":[{"path":"expected.txt","bytes":1,
                            "sha256":__import__("hashlib").sha256(b"x").hexdigest()}]}
        (out/"unexpected.txt").write_text("z",encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"file set mismatch"):
            collector.verify_file_inventory(out,expected)
        (out/"unexpected.txt").unlink()
        target=self.root/"target.txt"
        target.write_text("x",encoding="utf-8")
        try:
            (out/"link.txt").symlink_to(target)
        except (OSError,NotImplementedError):
            self.skipTest("symlink creation is unavailable")
        with self.assertRaisesRegex(ValueError,"symbolic link"):
            collector.verify_file_inventory(out,expected)

    def test_exact_artifact_lookup_rejects_duplicate_and_expired_artifacts(self):
        artifact={"id":1,"name":"pps-evidence-kge-core-44-attempt-2","expired":False}
        self.assertEqual(collector.find_exact_artifact([artifact],artifact["name"]),artifact)
        with self.assertRaisesRegex(ValueError,"duplicate active"):
            collector.find_exact_artifact([artifact,{**artifact,"id":2}],artifact["name"])
        with self.assertRaisesRegex(ValueError,"expired"):
            collector.find_exact_artifact([{**artifact,"expired":True}],artifact["name"])
        self.assertIsNone(collector.find_exact_artifact([],"missing"))

if __name__=="__main__":
    unittest.main(verbosity=2)
