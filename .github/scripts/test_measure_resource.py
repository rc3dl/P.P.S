from __future__ import annotations
import json, subprocess, sys, tempfile, unittest
from pathlib import Path
SCRIPT=Path(__file__).with_name("measure_resource.py")
class MeasureResourceTests(unittest.TestCase):
    def run_helper(self, output:Path, observed:Path, code:int):
        command=[sys.executable,str(SCRIPT),"--resource","test-resource","--operation","test-operation",
          "--job-name","test-job","--observe",f"out={observed}","--output",str(output),"--",
          sys.executable,"-c",code]
        return subprocess.run(command,capture_output=True,text=True,check=False)
    def test_records_versions_duration_and_filesystem_delta(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); output=root/"events.jsonl"; target=root/"observed"
            target.mkdir()
            code=f"from pathlib import Path; Path({str(target/'file.txt')!r}).write_text('measured')"
            result=self.run_helper(output,target,code)
            self.assertEqual(result.returncode,0,result.stderr)
            event=json.loads(output.read_text().splitlines()[0])
            self.assertEqual(event["status"],"PASSED")
            self.assertEqual(event["logical_consumer"],"test-job")
            self.assertEqual(event["observed_paths"]["out"]["filesystem_delta_bytes"],8)
            self.assertIsNone(event["download_bytes"])
            self.assertIn("node",event["versions"])
    def test_keeps_failed_status_and_exit_code(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); output=root/"events.jsonl"
            result=self.run_helper(output,root/"missing","raise SystemExit(7)")
            self.assertEqual(result.returncode,7)
            event=json.loads(output.read_text().splitlines()[0])
            self.assertEqual(event["status"],"FAILED")
            self.assertEqual(event["exit_code"],7)
if __name__=="__main__": unittest.main()
