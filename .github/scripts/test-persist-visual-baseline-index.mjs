import test from "node:test";
import assert from "node:assert/strict";
import {mergeBaselineEntries,validatePreviousBundle} from "./persist-visual-baseline-index.mjs";

function hash(value){return value.repeat(64).slice(0,64);}
function validEntry(runId,artifactId){
 return {
  scenario_id:"home.guest.default",fingerprint:hash("a"),identity:{run_id:runId},
  evidence:{app_quality_artifact:{id:artifactId}}
 };
}
test("merges append-only baseline history without duplicating exact scenario fingerprints",()=>{
 const first=validEntry(1,10),second=validEntry(2,20);
 const merged=mergeBaselineEntries([first],[first,second]);
 assert.deepEqual(merged,[first,second]);
});
test("does not collapse different fingerprints from the same scenario",()=>{
 const first=validEntry(1,10),second={...validEntry(2,20),fingerprint:hash("b")};
 assert.equal(mergeBaselineEntries([first],[second]).length,2);
});
test("rejects an artifact index with the wrong run, branch, or bytes digest",()=>{
 const index={schema:1,entries:[],identity:{repository:"rc3dl/P.P.S",branch:"refs/heads/feat/test",source_sha256:hash("a"),run_id:77}};
 const indexBytes=Buffer.from(JSON.stringify(index));
 const run={id:77,run_number:7,run_attempt:1,head_sha:hash("a"),repository:"rc3dl/P.P.S",branch:"feat/test",ref:"refs/heads/feat/test",path:".github/workflows/skills-audit.yml",workflow_ref:"rc3dl/P.P.S/.github/workflows/skills-audit.yml@refs/heads/feat/test"};
 const artifact={id:900,name:"pps-visual-baseline-memory",workflow_run:{id:77},expired:false,expires_at:"2027-01-20T00:00:00Z"};
 const provenance={schema:1,repository:run.repository,ref:run.ref,branch:run.branch,run_id:77,run_number:7,run_attempt:1,source_sha256:run.head_sha,workflow_file:run.path,workflow_ref:run.workflow_ref,workflow_sha:run.head_sha,producer_job_id:800,producer_job_name:"finalize-review",artifact_name:artifact.name,index_sha256:""};
 provenance.index_sha256=(await import("node:crypto")).createHash("sha256").update(indexBytes).digest("hex");
 assert.throws(()=>validatePreviousBundle({index,provenance,run,artifact,indexBytes}),/index source SHA/);
 const correct={...index,identity:{...index.identity,source_sha256:run.head_sha}};
 const correctBytes=Buffer.from(JSON.stringify(correct));
 provenance.index_sha256=(await import("node:crypto")).createHash("sha256").update(correctBytes).digest("hex");
 assert.equal(validatePreviousBundle({index:correct,provenance,run,artifact,indexBytes:correctBytes}),true);
 provenance.index_sha256="0".repeat(64);
 assert.throws(()=>validatePreviousBundle({index:correct,provenance,run,artifact,indexBytes:correctBytes}),/content SHA-256/);
});
