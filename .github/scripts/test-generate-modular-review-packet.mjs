import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {loadFlowDExecution,resolveReviewEvidenceRoot} from "./generate-modular-review-packet.mjs";

test("finalizer resolves the explicitly declared raw-evidence path from repository working directory",()=>{
 const repositoryRoot=process.cwd();
 assert.equal(
  resolveReviewEvidenceRoot("artifacts/raw-evidence",path.join(repositoryRoot,"artifacts/final-review")),
  path.join(repositoryRoot,"artifacts/raw-evidence")
 );
});
test("finalizer only uses the legacy nested evidence directory when no explicit path is provided",()=>{
 const output=path.join("/workspace/repo","artifacts/final-review");
 assert.equal(resolveReviewEvidenceRoot(null,output),path.join(output,"evidence"));
});

const flowDSteps=[
 "D.impeccable","D.design-taste-frontend","D.web-design-guidelines","D.break-ui",
 "D.fix-layout-shift","D.mobile-native","D.improve-animations","D.find-animation-opportunities",
 "D.animation-performance","D.interrupt-ui","D.review-animations","D.emil-design-eng",
];
function validFlowDReport(identity){
 return {
  schema:1,workflow_id:"D",repository:identity.repository,commit_sha:identity.commit_sha,
  status:"agent-review-required",complete:false,
  tested_dist:{path:"dist",tree_sha256:"a".repeat(64),file_count:3},
  screenshots:[
   {viewport:"desktop-1440",sha256:"b".repeat(64)},
   {viewport:"tablet-768",sha256:"c".repeat(64)},
   {viewport:"mobile-390",sha256:"d".repeat(64)},
  ],
  stages:flowDSteps.map((step_id)=>({step_id,status:"agent-review-required",evidence:["fresh screenshots"]})),
  limitations:["No independent sub-agent runtime."],
 };
}
test("Flow D review loader verifies the exact repository/SHA, screenshot hashes and twelve-stage order",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"pps-flow-d-packet-"));
 try{
  const identity={repository:"rc3dl/P.P.S",commit_sha:"1".repeat(40)};
  const relative=path.join("units","skills-probes","artifacts","job-evidence","flow-d","flow-d-execution.json");
  const file=path.join(root,relative);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,JSON.stringify(validFlowDReport(identity)));
  const loaded=loadFlowDExecution(root,identity);
  assert.equal(loaded.status,"agent-review-required");
  assert.equal(loaded.identity_matches,true);
  assert.equal(loaded.complete,false);
  assert.equal(loaded.report.stages.length,12);
  assert.match(loaded.file_sha256,/^[a-f0-9]{64}$/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("Flow D review loader blocks missing reports and mismatched SHAs",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"pps-flow-d-packet-"));
 try{
  const identity={repository:"rc3dl/P.P.S",commit_sha:"1".repeat(40)};
  assert.equal(loadFlowDExecution(root,identity).status,"missing");
  const relative=path.join("units","skills-probes","artifacts","job-evidence","flow-d","flow-d-execution.json");
  const file=path.join(root,relative);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,JSON.stringify(validFlowDReport({repository:identity.repository,commit_sha:"2".repeat(40)})));
  const loaded=loadFlowDExecution(root,identity);
  assert.equal(loaded.status,"invalid");
  assert.equal(loaded.identity_matches,false);
  assert.ok(loaded.errors.some(error=>error.includes("exact audited SHA")));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("Flow D review loader rejects a missing stage, screenshot or unbound screenshot",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"pps-flow-d-packet-"));
 try{
  const identity={repository:"rc3dl/P.P.S",commit_sha:"1".repeat(40)};
  const relative=path.join("units","skills-probes","artifacts","job-evidence","flow-d","flow-d-execution.json");
  const file=path.join(root,relative);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const report=validFlowDReport(identity);
  report.stages.pop();
  report.screenshots[0].sha256="invalid";
  fs.writeFileSync(file,JSON.stringify(report));
  const loaded=loadFlowDExecution(root,identity);
  assert.equal(loaded.status,"invalid");
  assert.ok(loaded.errors.some(error=>error.includes("twelve stages")));
  assert.ok(loaded.errors.some(error=>error.includes("screenshot")));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
