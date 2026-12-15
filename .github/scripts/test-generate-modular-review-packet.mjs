import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {createHash} from "node:crypto";
const requireHash=value=>createHash("sha256").update(value).digest("hex");
import {loadFlowDExecution,resolveReviewEvidenceRoot,preserveCanonicalCandidateEvidence,refreshReviewPacketManifest} from "./generate-modular-review-packet.mjs";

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


test("finalizer copies canonical candidate verification files into the exact review-packet paths",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"pps-candidate-packet-"));
 try{
  const evidenceRoot=path.join(root,"raw-evidence");
  const outputRoot=path.join(root,"final-review");
  const source=path.join(evidenceRoot,"artifacts","skills-audit");
  fs.mkdirSync(source,{recursive:true});
  const expected={
   "candidate-verification.json":JSON.stringify({status:"verified",commit_sha:"1".repeat(40)}),
   "pages-artifact-manifest.txt":"MANIFEST_SHA256="+"a".repeat(64)+"\\n",
  };
  for(const [name,value] of Object.entries(expected))fs.writeFileSync(path.join(source,name),value);
  const result=preserveCanonicalCandidateEvidence(evidenceRoot,outputRoot,true);
  assert.equal(result.status,"copied");
  assert.equal(result.files.length,2);
  for(const [name,value] of Object.entries(expected)){
   const copied=path.join(outputRoot,"evidence","artifacts","skills-audit",name);
   assert.equal(fs.readFileSync(copied,"utf8"),value);
   assert.ok(result.files.some(file=>file.path.endsWith(name)&&file.sha256.length===64));
  }
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test("finalizer fails closed when an eligible candidate lacks either canonical proof file",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"pps-candidate-packet-"));
 try{
  const evidenceRoot=path.join(root,"raw-evidence");
  const outputRoot=path.join(root,"final-review");
  const source=path.join(evidenceRoot,"artifacts","skills-audit");
  fs.mkdirSync(source,{recursive:true});
  fs.writeFileSync(path.join(source,"candidate-verification.json"),"{}");
  assert.throws(
   ()=>preserveCanonicalCandidateEvidence(evidenceRoot,outputRoot,true),
   /missing canonical review evidence: pages-artifact-manifest/
  );
  assert.equal(fs.existsSync(path.join(outputRoot,"evidence")),false);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test("finalizer records absent candidate proofs without blocking diagnostic-only review packets",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"pps-candidate-packet-"));
 try{
  const result=preserveCanonicalCandidateEvidence(path.join(root,"raw-evidence"),path.join(root,"final-review"),false);
  assert.equal(result.status,"missing");
  assert.deepEqual(result.missing,["candidate-verification.json","pages-artifact-manifest.txt"]);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});


test("final manifest refresh rebinds packet edits and all files added after initial packet generation",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"pps-review-manifest-refresh-"));
 try{
  const packet="Final review packet after visual-memory reference was appended.\\n";
  fs.writeFileSync(path.join(root,"GPT6-REVIEW-PACKET.md"),packet);
  const candidateDir=path.join(root,"evidence","artifacts","skills-audit");
  const visualDir=path.join(root,"visual-baseline-memory");
  fs.mkdirSync(candidateDir,{recursive:true});
  fs.mkdirSync(visualDir,{recursive:true});
  fs.writeFileSync(path.join(candidateDir,"candidate-verification.json"),JSON.stringify({status:"verified"})+"\n");
  fs.writeFileSync(path.join(candidateDir,"pages-artifact-manifest.txt"),"MANIFEST_SHA256="+"a".repeat(64)+"\n");
  for(const name of ["COMPARISON-REVIEW.md","baseline-artifact-provenance.json","visual-baseline-index.json","visual-comparison-manifest.json"]){
   fs.writeFileSync(path.join(visualDir,name),"visual metadata: "+name+"\\n");
  }
  fs.writeFileSync(path.join(root,"gpt6-review-manifest.json"),JSON.stringify({
   schema:2,repository:"rc3dl/P.P.S",commit_sha:"1".repeat(40),
   packet_sha256:"stale",files:[{path:"old.txt",bytes:1,sha256:"stale"}],
   candidate_eligible:true,candidate_evidence_status:"copied"
  }));
  const manifest=refreshReviewPacketManifest(root);
  assert.equal(manifest.packet_sha256,requireHash(packet));
  const paths=manifest.files.map(x=>x.path);
  assert.ok(paths.includes("GPT6-REVIEW-PACKET.md"));
  assert.ok(paths.includes("evidence/artifacts/skills-audit/candidate-verification.json"));
  assert.ok(paths.includes("evidence/artifacts/skills-audit/pages-artifact-manifest.txt"));
  for(const name of ["COMPARISON-REVIEW.md","baseline-artifact-provenance.json","visual-baseline-index.json","visual-comparison-manifest.json"]){
   assert.ok(paths.includes("visual-baseline-memory/"+name));
  }
  for(const item of manifest.files){
   const bytes=fs.readFileSync(path.join(root,item.path));
   assert.equal(item.bytes,bytes.length);
   assert.equal(item.sha256,requireHash(bytes));
  }
  assert.equal(JSON.parse(fs.readFileSync(path.join(root,"gpt6-review-manifest.json"),"utf8")).packet_sha256,requireHash(packet));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
