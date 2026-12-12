#!/usr/bin/env python3
import hashlib
import importlib.util
import io
import json
import stat
import urllib.error
from email.message import Message
from unittest.mock import patch
import tempfile
import unittest
import zipfile
from email.message import Message
from unittest.mock import patch
import urllib.error
import github_artifact_download as artifact_download
from pathlib import Path

HERE=Path(__file__).parent
spec=importlib.util.spec_from_file_location("candidate_archive",HERE/"verify_candidate_archive.py")
candidate=importlib.util.module_from_spec(spec)
spec.loader.exec_module(candidate)
download_spec=importlib.util.spec_from_file_location("uploaded_candidate",HERE/"verify_uploaded_candidate.py")
uploaded=importlib.util.module_from_spec(download_spec)
download_spec.loader.exec_module(uploaded)

manifest_spec=importlib.util.spec_from_file_location("artifact_manifest",HERE/"artifact_manifest.py")
manifest=importlib.util.module_from_spec(manifest_spec)
manifest_spec.loader.exec_module(manifest)

class CandidateArchiveTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.root=Path(self.temp.name)
        self.dist=self.root/"dist"
        (self.dist/"assets").mkdir(parents=True)
        (self.dist/"index.html").write_text("<main>candidate</main>",encoding="utf-8")
        (self.dist/".nojekyll").write_text("",encoding="utf-8")
        (self.dist/"assets"/"app.js").write_text("console.log('candidate')",encoding="utf-8")
        self.sha="a"*40
        self.run_id=123456
        self.run_attempt=2
        manifest.create(self.dist,self.sha,self.run_id,54,self.run_attempt)
        self.manifest_sha=manifest.digest(self.dist/manifest.MANIFEST)
        self.archive=self.root/"candidate.zip"
        self.write_zip(self.archive,self.dist)
        self.artifact_digest="sha256:"+candidate.sha256(self.archive)
        self.destination=self.root/"out"

    def tearDown(self):
        self.temp.cleanup()

    @staticmethod
    def write_zip(target, source):
        with zipfile.ZipFile(target,"w",compression=zipfile.ZIP_DEFLATED) as archive:
            for path in sorted(source.rglob("*")):
                if path.is_file():
                    archive.write(path,path.relative_to(source).as_posix())

    def test_github_metadata_json_request(self):
        response=io.BytesIO(b'{"artifacts":[{"id":7}]}')
        with patch.object(uploaded.urllib.request,"urlopen",return_value=response):
            result=uploaded.github_json("https://api.github.com/repos/example/repo/actions/artifacts","fixture-token")
        self.assertEqual(result,{"artifacts":[{"id":7}]})

    def test_candidate_artifact_lookup_retries_until_github_indexes_upload(self):
        artifact={"id":99,"name":"pps-pages-candidate-9","expired":False,"created_at":"2026-12-12T10:00:00Z"}
        with patch.object(uploaded,"github_json",side_effect=[{"artifacts":[]},{"artifacts":[artifact]}]) as lookup:
            with patch.object(uploaded.time,"sleep") as sleep:
                result=uploaded.find_candidate_artifact("example/repo",123456,"fixture-token","pps-pages-candidate-9")
        self.assertEqual(result["id"],99)
        self.assertEqual(lookup.call_count,2)
        sleep.assert_called_once_with(2)

    def test_candidate_artifact_lookup_fails_closed_after_retry_limit(self):
        with patch.object(uploaded,"github_json",return_value={"artifacts":[]}) as lookup:
            with patch.object(uploaded.time,"sleep") as sleep:
                result=uploaded.find_candidate_artifact("example/repo",123456,"fixture-token","pps-pages-candidate-9",attempts=3,delay=1)
        self.assertIsNone(result)
        self.assertEqual(lookup.call_count,3)
        self.assertEqual(sleep.call_count,2)

    def test_artifact_download_uses_signed_redirect_without_forwarding_token(self):
        headers=Message()
        headers["Location"]="https://blob.example/signed-artifact"
        redirect=urllib.error.HTTPError("https://api.github.com/repos/example/repo/actions/artifacts/7/zip",302,"Found",headers,None)
        class FakeOpener:
            request=None
            def open(self,request,timeout):
                self.request=request
                raise redirect
        fake=FakeOpener()
        target=self.root/"downloaded.zip"
        with patch.object(artifact_download,"build_opener",return_value=fake):
            with patch.object(artifact_download,"urlopen",return_value=io.BytesIO(b"exact-zip")) as signed_fetch:
                uploaded.download("https://api.github.com/repos/example/repo/actions/artifacts/7/zip","fixture-token",target)
        self.assertEqual(fake.request.headers.get("Authorization"),"Bearer fixture-token")
        signed_request=signed_fetch.call_args.args[0]
        self.assertNotIn("Authorization",signed_request.headers)
        self.assertEqual(target.read_bytes(),b"exact-zip")

    def test_evidence_download_does_not_forward_token_to_signed_storage(self):
        headers=Message()
        headers["Location"]="https://blob.example/signed-evidence"
        redirect=urllib.error.HTTPError("https://api.github.com/repos/example/repo/actions/artifacts/8/zip",302,"Found",headers,None)
        class FakeOpener:
            request=None
            def open(self,request,timeout):
                self.request=request
                raise redirect
        fake=FakeOpener()
        with patch.object(artifact_download,"build_opener",return_value=fake):
            with patch.object(artifact_download,"urlopen",return_value=io.BytesIO(b"evidence")) as signed_fetch:
                data=artifact_download.download_artifact_bytes("https://api.github.com/repos/example/repo/actions/artifacts/8/zip","fixture-token")
        self.assertEqual(data,b"evidence")
        self.assertEqual(fake.request.headers.get("Authorization"),"Bearer fixture-token")
        self.assertNotIn("Authorization",signed_fetch.call_args.args[0].headers)

    def test_initial_download_url_must_be_authenticated_github_api_https(self):
        for url in ("http://api.github.com/repos/example/repo/actions/artifacts/7/zip","https://example.com/artifact.zip","https://user:pass@api.github.com/repos/example/repo/actions/artifacts/7/zip","https://api.github.com/repos/example/repo/issues/1"):
            with self.subTest(url=url):
                with self.assertRaises(SystemExit):
                    artifact_download.open_artifact_download(url,"fixture-token")

    def test_insecure_redirect_target_is_rejected(self):
        headers=Message()
        headers["Location"]="http://blob.example/signed-artifact"
        redirect=urllib.error.HTTPError("https://api.github.com/repos/example/repo/actions/artifacts/7/zip",302,"Found",headers,None)
        class FakeOpener:
            def open(self,request,timeout):
                raise redirect
        with patch.object(artifact_download,"build_opener",return_value=FakeOpener()):
            with self.assertRaises(SystemExit):
                artifact_download.open_artifact_download("https://api.github.com/repos/example/repo/actions/artifacts/7/zip","fixture-token")

    def test_redirect_limit_is_enforced(self):
        first_headers=Message()
        first_headers["Location"]="https://blob.example/0"
        first=urllib.error.HTTPError("https://api.github.com/repos/example/repo/actions/artifacts/7/zip",302,"Found",first_headers,None)
        def next_redirect(request,timeout):
            index=redirected.call_count
            headers=Message()
            headers["Location"]="https://blob.example/"+str(index+1)
            raise urllib.error.HTTPError(request.full_url,302,"Found",headers,None)
        class FakeOpener:
            def open(self,request,timeout):
                raise first
        with patch.object(artifact_download,"build_opener",return_value=FakeOpener()):
            with patch.object(artifact_download,"urlopen",side_effect=next_redirect) as redirected:
                with self.assertRaises(SystemExit):
                    artifact_download.open_artifact_download("https://api.github.com/repos/example/repo/actions/artifacts/7/zip","fixture-token")
                self.assertEqual(redirected.call_count,5)

    def test_unexpected_github_http_error_is_not_a_download(self):
        failure=urllib.error.HTTPError("https://api.github.com/repos/example/repo/actions/artifacts/7/zip",403,"Forbidden",Message(),None)
        class FakeOpener:
            def open(self,request,timeout):
                raise failure
        with patch.object(artifact_download,"build_opener",return_value=FakeOpener()):
            with self.assertRaises(urllib.error.HTTPError):
                artifact_download.open_artifact_download("https://api.github.com/repos/example/repo/actions/artifacts/7/zip","fixture-token")

    def test_exact_candidate_archive_passes_and_keeps_hidden_file(self):
        candidate.verify_archive(self.archive,self.artifact_digest,self.sha,self.run_id,self.run_attempt,self.manifest_sha,self.destination)
        self.assertTrue((self.destination/".nojekyll").is_file())

    def test_wrong_zip_digest_is_rejected(self):
        with self.assertRaises(SystemExit):
            candidate.verify_archive(self.archive,"sha256:"+"0"*64,self.sha,self.run_id,self.run_attempt,self.manifest_sha,self.destination)

    def test_wrong_sha_is_rejected(self):
        with self.assertRaises(SystemExit):
            candidate.verify_archive(self.archive,self.artifact_digest,"b"*40,self.run_id,self.run_attempt,self.manifest_sha,self.destination)

    def test_wrong_audit_run_is_rejected(self):
        with self.assertRaises(SystemExit):
            candidate.verify_archive(self.archive,self.artifact_digest,self.sha,self.run_id+1,self.run_attempt,self.manifest_sha,self.destination)

    def test_wrong_run_attempt_is_rejected(self):
        with self.assertRaises(SystemExit):
            candidate.verify_archive(self.archive,self.artifact_digest,self.sha,self.run_id,self.run_attempt+1,self.manifest_sha,self.destination)

    def test_wrong_manifest_digest_is_rejected(self):
        with self.assertRaises(SystemExit):
            candidate.verify_archive(self.archive,self.artifact_digest,self.sha,self.run_id,self.run_attempt,"0"*64,self.destination)

    def test_zip_path_traversal_is_rejected(self):
        bad=self.root/"bad.zip"
        with zipfile.ZipFile(bad,"w") as archive:
            archive.writestr("../escape.txt","bad")
        with self.assertRaises(SystemExit):
            candidate.verify_archive(bad,"sha256:"+candidate.sha256(bad),self.sha,self.run_id,self.run_attempt,self.manifest_sha,self.destination)

    def test_zip_windows_path_traversal_is_rejected(self):
        bad=self.root/"windows-traversal.zip"
        with zipfile.ZipFile(bad,"w") as archive:
            archive.writestr(r"..\\escape.txt","bad")
        with self.assertRaisesRegex(SystemExit,"unsafe ZIP entry path"):
            candidate.verify_archive(bad,"sha256:"+candidate.sha256(bad),self.sha,self.run_id,self.run_attempt,self.manifest_sha,self.destination)

    def test_zip_drive_path_is_rejected(self):
        bad=self.root/"drive-path.zip"
        with zipfile.ZipFile(bad,"w") as archive:
            archive.writestr("C:/outside.txt","bad")
        with self.assertRaisesRegex(SystemExit,"unsafe ZIP entry path"):
            candidate.verify_archive(bad,"sha256:"+candidate.sha256(bad),self.sha,self.run_id,self.run_attempt,self.manifest_sha,self.destination)

    def test_zip_symbolic_link_is_rejected(self):
        bad=self.root/"symlink.zip"
        info=zipfile.ZipInfo("escape-link")
        info.create_system=3
        info.external_attr=(stat.S_IFLNK|0o777)<<16
        with zipfile.ZipFile(bad,"w") as archive:
            archive.writestr(info,"../outside.txt")
        with self.assertRaises(SystemExit):
            candidate.verify_archive(bad,"sha256:"+candidate.sha256(bad),self.sha,self.run_id,self.run_attempt,self.manifest_sha,self.destination)

    def test_modified_archive_content_is_rejected(self):
        bad=self.root/"tampered.zip"
        with zipfile.ZipFile(bad,"w",compression=zipfile.ZIP_DEFLATED) as archive:
            for path in sorted(self.dist.rglob("*")):
                if path.is_file() and path.name != manifest.MANIFEST:
                    data=path.read_bytes()
                    if path.name=="app.js":
                        data=b"tampered"
                    archive.writestr(path.relative_to(self.dist).as_posix(),data)
            archive.writestr(manifest.MANIFEST,(self.dist/manifest.MANIFEST).read_bytes())
        with self.assertRaises(SystemExit):
            candidate.verify_archive(bad,"sha256:"+candidate.sha256(bad),self.sha,self.run_id,self.run_attempt,self.manifest_sha,self.destination)

    def test_empty_symlink_extraction_destination_is_rejected(self):
        outside=self.root/"outside-empty"
        outside.mkdir()
        link=self.root/"out-link"
        try:
            link.symlink_to(outside,target_is_directory=True)
        except (OSError,NotImplementedError):
            self.skipTest("symlinks are unavailable on this runner")
        with self.assertRaisesRegex(SystemExit,"symbolic link"):
            candidate.verify_archive(self.archive,self.artifact_digest,self.sha,self.run_id,self.run_attempt,self.manifest_sha,link)
        self.assertEqual(list(outside.iterdir()),[])

    def test_file_extraction_destination_is_rejected(self):
        file_target=self.root/"not-a-directory"
        file_target.write_text("keep",encoding="utf-8")
        with self.assertRaisesRegex(SystemExit,"real directory"):
            candidate.verify_archive(self.archive,self.artifact_digest,self.sha,self.run_id,self.run_attempt,self.manifest_sha,file_target)
        self.assertEqual(file_target.read_text(encoding="utf-8"),"keep")

if __name__=="__main__":
    unittest.main(verbosity=2)


    def test_candidate_archive_rejects_wrong_producer_job_id(self):
        source={
            "repository":"rc3dl/P.P.S","commit_sha":self.sha,"run_id":self.run_id,
            "job_id":77,"job_name":"app-quality","run_attempt":1,
            "artifact_id":88,"artifact_name":"pps-app-dist-54-attempt-1",
            "artifact_digest":"sha256:"+"e"*64
        }
        data={
            "schema":2,"commit_sha":self.sha,"run_id":self.run_id,"run_number":54,
            "run_attempt":self.run_attempt,
            "producer":{"job_id":123,"job_name":"candidate-validation","run_attempt":self.run_attempt,"suite":"full"},
            "source_app_build":source,"generated_at":"2026-12-12T18:00:00Z",
            "files":{rel:{"sha256":hashlib.sha256(path.read_bytes()).hexdigest(),"bytes":path.stat().st_size}
                     for path in self.dist.rglob("*") if path.is_file() and path.name!=manifest.MANIFEST}
        }
        (self.dist/manifest.MANIFEST).write_text(json.dumps(data,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
        self.manifest_sha=manifest.digest(self.dist/manifest.MANIFEST)
        self.write_zip(self.archive,self.dist)
        self.artifact_digest="sha256:"+candidate.sha256(self.archive)
        with self.assertRaisesRegex(SystemExit,"producer job ID mismatch"):
            candidate.verify_archive(
                self.archive,self.artifact_digest,self.sha,self.run_id,self.run_attempt,
                self.manifest_sha,self.destination,producer_job_id=999,
                producer_job_name="candidate-validation",suite="full",source_app_build=source,require_schema2=True
            )

if __name__=="__main__":
    unittest.main(verbosity=2)
