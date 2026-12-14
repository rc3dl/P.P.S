import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {buildBaselineIndex} from "./build-visual-baseline-index.mjs";

function write(root,relative,content){
 const file=path.join(root,relative);fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file,content);return file;
}
const hash="a".repeat(64);
function setup(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"pps-baseline-build-"));
 const evidence=path.join(root,"evidence");
 const app=path.join(evidence,"units/app-quality/artifacts/job-evidence");
 const appBuild=path.join(evidence,"units/app-build/artifacts/job-evidence");
 const dist=path.join(evidence,"units/app-build/artifacts/tested-application-build");
 const skills=path.join(evidence,"units/skills-integrity/artifacts/skills-installation-bundle");
 const route={id:"home",hash:"#inicio"};
 const fixture={id:"default",description:"Synthetic fixture"};
 const viewport={id:"mobile-390",width:390,height:844,dpr:1};
 write(root,"src/App.jsx",'import "./styles.css"; export default function App() { return null; }');
 write(root,"src/styles.css",".app { color: #000; }");
 write(root,"tests/e2e/home.spec.js",'import "./helpers/mock.js"; test("home",async()=>{});');
 write(root,"tests/e2e/helpers/mock.js",'export const fixture = "default";');
 for(const file of ["package.json","package-lock.json","playwright.config.js",".github/scripts/collect-visual-coverage-evidence.mjs",".github/scripts/visual-baseline-memory.mjs",".github/scripts/build-visual-baseline-index.mjs",".github/scripts/visual-findings-review.mjs"])write(root,file,"{}");
 write(app,"visual-coverage/visual-coverage-evidence.json","{}");
 const shot=write(app,"test-results/visual-module-coverage/home-mobile-390.png","png-bytes");
 const shotBytes=fs.statSync(shot).size;
 const shotHash=crypto.createHash("sha256").update(fs.readFileSync(shot)).digest("hex");
 const coverage={
  identity:{},summary:{total_scenario_count:2},
  scenarios:[
   {id:"home.guest.default",status:"PASSED_CLEAN",execution:{status:"PASSED_CLEAN",retry_count:0,attempts:[{status:"passed"}]},test_file:"tests/e2e/home.spec.js",test_name:"Home clean",viewport_evidence:{status:"complete",files:[{viewport_id:"mobile-390",path:"home-mobile-390.png",bytes:shotBytes,sha256:shotHash}]}}
  ]
 };
 write(app,"visual-coverage/visual-coverage-evidence.json",JSON.stringify(coverage));
 const appProv={repository:"rc3dl/P.P.S",commit_sha:"a".repeat(40),run_id:100,run_number:10,run_attempt:1,job_id:200,job_name:"app-quality",artifact_role:"job-evidence",artifact_name:"app-evidence",suite:"impact",diagnostic_only:true,workflow_ref:"repo/workflow@refs/heads/feat/test",workflow_file:".github/workflows/skills-audit.yml",workflow_sha:"a".repeat(40),workflow_blob_sha:"b".repeat(40)};
 write(app,"artifact-provenance.json",JSON.stringify(appProv));
 const distFile=write(dist,"dist/index.html","<html></html>");
 const distBytes=fs.statSync(distFile).size;
 const distHash=crypto.createHash("sha256").update(fs.readFileSync(distFile)).digest("hex");
 const distProv={files:[{path:"dist/index.html",bytes:distBytes,sha256:distHash}],repository:"rc3dl/P.P.S",commit_sha:"a".repeat(40),run_id:100,run_number:10,run_attempt:1,job_id:201,job_name:"app-build",artifact_role:"tested-application-build",artifact_name:"pps-app-dist-10-attempt-1",suite:"impact",workflow_ref:"repo/workflow@refs/heads/feat/test",workflow_file:".github/workflows/skills-audit.yml",workflow_sha:"a".repeat(40),workflow_blob_sha:"b".repeat(40)};
 write(dist,"artifact-provenance.json",JSON.stringify(distProv));
 const appBuildProv={repository:"rc3dl/P.P.S",commit_sha:"a".repeat(40),run_id:100,run_number:10,run_attempt:1,job_id:201,job_name:"app-build",artifact_role:"job-evidence",artifact_name:"app-build-evidence",suite:"impact",diagnostic_only:true,workflow_ref:"repo/workflow@refs/heads/feat/test",workflow_file:".github/workflows/skills-audit.yml",workflow_sha:"a".repeat(40),workflow_blob_sha:"b".repeat(40)};
 write(appBuild,"artifact-provenance.json",JSON.stringify(appBuildProv));
 write(skills,"manifest.json",JSON.stringify({skills:[{id:"emil-design-eng"}]}));
 write(skills,"skills/emil-design-eng/SKILL.md","# skill");
 write(appBuild,"resource-telemetry.jsonl",JSON.stringify({resource:"application-build",versions:{node:"v22.23.5",platform:"Linux x64"},runner_arch:"X64",runner_image_os:"ubuntu24"}));
 write(app,"test-results/results.json",JSON.stringify({config:{version:"1.65.2",metadata:{ppsRuntime:{playwright_version:"1.65.2",chromium_version:"159.0.8154.6",chromium_revision:"1255"}},projects:[{use:{browserName:"chromium"}}]}}));
 const registry={
  routes:[route],route_role_matrix:{home:{guest:{access:"allowed"}}},adminModuleAccess:{guest:[]},
  fixtures:[fixture],reference_viewports:[viewport],stress_viewports:[],
  visual_scenarios:[{id:"home.guest.default",route_id:"home",role:"guest",module:"home",state:"public",fixture_id:"default",test_file:"tests/e2e/home.spec.js",test_name:"Home clean",source_files:["src/App.jsx","src/styles.css"],skill_ids:["emil-design-eng"],viewport_ids:["mobile-390"],stress_viewport_ids:[]}],
  state_coverage:[{id:"student.registration",route_id:"home",role:"student",module:"registration",state:"create",fixture_id:"default",test_file:"tests/e2e/home.spec.js",test_name:"Registration"}]
 };
 const expiry="2027-01-13T18:22:00Z";
 const artifactEvidence={id:1,name:"app-evidence",digest:"sha256:"+"c".repeat(64)};
 const artifactDist={id:2,name:"dist",digest:"sha256:"+"d".repeat(64)};
 const auditIndex={
  identity:{repository:"rc3dl/P.P.S",commit_sha:"a".repeat(40),run_id:100,run_number:10,latest_run_attempt:1,ref:"refs/heads/feat/test",workflow_file:appProv.workflow_file,workflow_ref:appProv.workflow_ref,workflow_sha:appProv.workflow_sha,workflow_blob_sha:appProv.workflow_blob_sha,suite:"impact",diagnostic_only:true},
  jobs:{
   "app-quality":{conclusion:"success",evidence_validation:{status:"verified"},evidence_artifact:artifactEvidence},
   "app-build":{conclusion:"success",evidence_validation:{status:"verified"},role_artifact_validation:{status:"verified"},role_artifact:artifactDist},
   "skills-integrity":{conclusion:"success",evidence_validation:{status:"verified"},role_artifact_validation:{status:"verified"}},
   "skills-probes":{evidence_validation:{status:"verified"}}
  },
  artifacts:[{...artifactEvidence,expired:false,expires_at:expiry},{...artifactDist,expired:false,expires_at:expiry}]
 };
 write(evidence,"units/skills-integrity/artifacts/skills-installation-bundle/manifest.json",JSON.stringify({skills:[{id:"emil-design-eng"}]}));
 write(evidence,"units/skills-probes/artifacts/job-evidence/visual-review/summary.json",JSON.stringify({source_preservation:{raw_reports_preserved:true},native_layout_contract:{status:"passed"},items:[]}));
 write(evidence,"audit-evidence-index.json",JSON.stringify(auditIndex));
 return {root,evidence,registry,auditIndex};
}

test("builds only scenario-specific visual baselines from verified clean evidence",async()=>{
 const {root,evidence,registry}=setup();
 try{
  const result=buildBaselineIndex({evidenceRoot:evidence,registry,repositoryRoot:root,generatedAt:"2026-12-14T18:00:00Z"});
  assert.equal(result.summary.baseline_entries_created,1);
  assert.equal(result.entries.length,1);
  assert.equal(result.entries[0].scenario_id,"home.guest.default");
  assert.equal(result.entries[0].identity.branch,"refs/heads/feat/test");
  assert.equal(result.entries[0].identity.producer_job_name,"app-quality");
  assert.equal(result.entries[0].evidence.tested_dist_artifact.producer.job_name,"app-build");
  assert.equal(result.entries[0].evidence.tested_dist_artifact.producer.job_id,201);
  assert.equal(result.scenario_decisions.find(x=>x.scenario_id==="student.registration").state,"NOT_RUN");
  assert.equal(result.identity.diagnostic_only,true);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("blocks baseline creation if Playwright did not capture actual Chromium version and revision",()=>{
 const {root,evidence,registry}=setup();
 try{
  const resultsPath=path.join(evidence,"units/app-quality/artifacts/job-evidence/test-results/results.json");
  const results=JSON.parse(fs.readFileSync(resultsPath,"utf8"));
  delete results.config.metadata.ppsRuntime;
  fs.writeFileSync(resultsPath,JSON.stringify(results));
  const report=buildBaselineIndex({evidenceRoot:evidence,registry,repositoryRoot:root});
  assert.equal(report.entries.length,0);
  assert.equal(report.summary.blocked,2);
  assert(report.scenario_decisions.every(item=>item.state==="BLOCKED"&&/Chromium runtime identity/.test(item.reason)));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("does not seed a clean baseline when required Design Taste evidence is absent",async()=>{
 const {root,evidence,registry}=setup();
 try{
  fs.rmSync(path.join(evidence,"units/skills-probes"),{recursive:true,force:true});
  const result=buildBaselineIndex({evidenceRoot:evidence,registry,repositoryRoot:root});
  assert.equal(result.entries.length,0);
  assert.equal(result.summary.blocked,2);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("retains home scenarios for human review instead of hiding their open findings",async()=>{
 const {root,evidence,registry}=setup();
 try{
  write(evidence,"units/skills-probes/artifacts/job-evidence/visual-review/summary.json",JSON.stringify({
   source_preservation:{raw_reports_preserved:true},native_layout_contract:{status:"passed"},
   items:[{classification:"needs-human-review",viewport:390,check:"heading-scale",selector:"h2#public-hub-title"}]
  }));
  const result=buildBaselineIndex({evidenceRoot:evidence,registry,repositoryRoot:root});
  assert.equal(result.entries.length,0);
  assert.equal(result.scenario_decisions.find(x=>x.scenario_id==="home.guest.default").state,"REVIEW_REQUIRED");
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
