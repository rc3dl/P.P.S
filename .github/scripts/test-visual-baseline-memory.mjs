import test from "node:test";
import assert from "node:assert/strict";
import {
  appendBaselineEntry,buildValidityFingerprint,createBaselineEntry,createBaselineIndex,
  evaluateBaselineReuse,planBaselineReuse,validateBaselineEntry
} from "./visual-baseline-memory.mjs";

const hash=letter=>letter.repeat(64);
const sourceSha=hash("a"),distSha=hash("6"),fixtureSha=hash("c"),registryScenarioSha=hash("d"),routeSha=hash("e");
const viewport={id:"mobile-390",width:390,height:844,dpr:1};
const scenario={
  id:"home.guest.mobile",route_id:"home",role:"guest",module:"home",state:"initial",fixture_id:"default",
  test_file:"tests/e2e/home.spec.js",test_name:"Home page is stable",evidence_kind:"visual",
  status:"PASSED_CLEAN",execution:{status:"PASSED_CLEAN",retry_count:0,attempts:[{status:"passed"}]},
  viewport_evidence:{status:"complete",expected_count:1,actual_count:1,files:[{viewport_id:viewport.id,path:"screens/home-mobile-390.png",bytes:2048,sha256:hash("f")}]}
};
const validity={
  registry_scenario_sha256:registryScenarioSha,route_definition_sha256:routeSha,fixture_sha256:fixtureSha,
  dist_sha256:distSha,dependencies:[
    {path:"src/App.jsx",sha256:hash("1")},
    {path:"src/styles.css",sha256:hash("2")},
    {path:"tests/e2e/home.spec.js",sha256:hash("3")}
  ],
  viewports:[viewport],
  runtime:{os:"ubuntu-latest",architecture:"x64",node_version:"v22.14.0",playwright_version:"1.65.2",browser_name:"chromium",browser_version:"159.0.8154.6",browser_revision:"1255"},
  skills:[{id:"emil-design-eng",source_sha256:hash("4")}]
};
const producer={repository:"rc3dl/P.P.S",sha256:sourceSha,run_id:754,run_number:754,run_attempt:1,job_name:"app-quality",job_id:12345};
const buildProducer={...producer,job_name:"app-build",job_id:12346};
const provenance={...producer,branch:"feat/full-skill-utilization",workflow:"P.P.S Skills and Quality Audit"};
const artifacts={
  app_quality:{id:9001,name:"pps-evidence-app-quality-754-attempt-1",digest:"sha256:"+hash("5"),expires_at:"2027-03-14T17:00:00Z",producer},
  tested_dist:{id:9002,name:"pps-app-dist-754-attempt-1",digest:"sha256:"+hash("7"),content_sha256:"sha256:"+distSha,expires_at:"2027-03-14T17:00:00Z",producer:buildProducer}
};
const create=overrides=>{
 const entry=createBaselineEntry({scenario:{...scenario,...overrides},validity,provenance,artifacts,recordedAt:"2026-12-14T17:00:00Z"});
 entry.evidence.screenshots=entry.evidence.screenshots.map(file=>({...file,memory_path:"screenshots/"+scenario.id+"/"+file.viewport_id+".png"}));
 return entry;
};
const availability={baseline_memory:true,tested_dist:true};

test("accepts exact 40-character Git commit identity separately from content SHA-256",()=>{
 const valid={...producer,sha256:"a".repeat(40)};
 const entry=createBaselineEntry({scenario,validity,provenance:{...provenance,sha256:"a".repeat(40)},artifacts:{
  app_quality:{...artifacts.app_quality,producer:{...producer,sha256:"a".repeat(40)}},
  tested_dist:{...artifacts.tested_dist,producer:{...buildProducer,sha256:"a".repeat(40)}}
 },recordedAt:"2026-12-14T17:00:00Z"});
 assert.equal(entry.identity.source_sha256,"a".repeat(40));
 assert.throws(()=>createBaselineEntry({scenario,validity,provenance:{...provenance,sha256:"abc"},artifacts}),/full Git commit SHA/);
});
test("accepts legacy baselines whose tested dist was produced by app-quality",()=>{
 const legacyArtifacts={...artifacts,tested_dist:{...artifacts.tested_dist,producer}};
 const entry=createBaselineEntry({scenario,validity,provenance,artifacts:legacyArtifacts,recordedAt:"2026-12-14T17:00:00Z"});
 assert.equal(entry.evidence.tested_dist_artifact.producer.job_name,"app-quality");
 assert.equal(validateBaselineEntry(entry),true);
});
test("fingerprint is deterministic for object-key order and dependency ordering",()=>{
 const first=buildValidityFingerprint({scenario,validity});
 const reordered=buildValidityFingerprint({scenario:{...scenario},validity:{...validity,runtime:{...validity.runtime},dependencies:[...validity.dependencies].reverse()}});
 assert.equal(first.fingerprint,reordered.fingerprint);
 const changed=buildValidityFingerprint({scenario,validity:{...validity,dist_sha256:hash("7")}});
 assert.notEqual(first.fingerprint,changed.fingerprint);
});
test("creates a clean visual baseline only with one pass, zero retries and every exact viewport capture",()=>{
 const entry=create();
 assert.equal(entry.state,"PASSED_CLEAN");
 assert.equal(entry.evidence.screenshots.length,1);
 assert.equal(entry.evidence.app_quality_artifact.id,9001);
 assert.equal(entry.evidence.tested_dist_artifact.id,9002);
});
test("rejects retries, failed tests and missing screenshots",()=>{
 assert.throws(()=>create({execution:{status:"PASSED_CLEAN",retry_count:1,attempts:[{status:"passed"},{status:"passed"}]}}),/retry/);
 assert.throws(()=>create({execution:{status:"FAILED",retry_count:0,attempts:[{status:"failed"}]}}),/Execution status must be PASSED_CLEAN/);
 assert.throws(()=>create({viewport_evidence:{status:"missing",expected_count:1,actual_count:0,files:[]}}),/complete screenshot/);
});
test("rejects open findings and mismatched evidence producers",()=>{
 assert.throws(()=>createBaselineEntry({scenario,validity,provenance,artifacts,openFindingIds:["F-12"]}),/Open findings/);
 const wrong={...artifacts,app_quality:{...artifacts.app_quality,producer:{...producer,sha256:hash("9")}}};
 assert.throws(()=>createBaselineEntry({scenario,validity,provenance,artifacts:wrong}),/producer does not match/);
});
test("reuses self-contained baseline images when the current memory artifact is available",()=>{
 const entry=create();
 assert.deepEqual(evaluateBaselineReuse(entry,{scenario,validity},{now:Date.parse("2026-12-15T00:00:00Z"),artifactAvailability:availability}),{state:"REUSED_VALID",reusable:true,reason:"all-validity-inputs-and-artifacts-match"});
 assert.equal(evaluateBaselineReuse(entry,{scenario,validity},{now:Date.parse("2026-12-15T00:00:00Z"),artifactAvailability:{baseline_memory:false}}).state,"EXPIRED");
});
test("keeps the GitHub archive digest distinct from the tested dist content fingerprint",()=>{
 const entry=create();
 assert.notEqual(entry.evidence.tested_dist_artifact.digest,entry.validity.dist_sha256);
 assert.equal(entry.evidence.tested_dist_artifact.content_sha256,entry.validity.dist_sha256);
});
test("rejects a tested dist whose content inventory does not match the baseline fingerprint",()=>{
 const wrong={...artifacts,tested_dist:{...artifacts.tested_dist,content_sha256:hash("8")}};
 assert.throws(()=>createBaselineEntry({scenario,validity,provenance,artifacts:wrong}),/content digest must match/);
});
test("source dependency change invalidates the tested unit",()=>{
 const entry=create();
 const current={scenario,validity:{...validity,dependencies:validity.dependencies.map(d=>d.path==="src/styles.css"?{...d,sha256:hash("8")}:d)}};
 assert.equal(evaluateBaselineReuse(entry,current,{now:Date.parse("2026-12-15T00:00:00Z"),artifactAvailability:availability}).state,"INVALIDATED");
});
test("fixture, viewport, Skill, browser and exact build changes each invalidate reuse",()=>{
 const entry=create();
 const changes=[
  {fixture_sha256:hash("8")},
  {viewports:[{...viewport,width:430}]},
  {skills:[{id:"emil-design-eng",source_sha256:hash("8")}]},
  {runtime:{...validity.runtime,browser_version:"160.0.0.0"}},
  {dist_sha256:hash("8")}
 ];
 for(const patch of changes)assert.equal(evaluateBaselineReuse(entry,{scenario,validity:{...validity,...patch}},{now:Date.parse("2026-12-15T00:00:00Z"),artifactAvailability:availability}).state,"INVALIDATED");
});
test("explicit full audits always force execution even when fingerprint is identical",()=>{
 assert.equal(evaluateBaselineReuse(create(),{scenario,validity},{forceFull:true,now:Date.parse("2026-12-15T00:00:00Z")}).state,"INVALIDATED");
});
test("visual reuse depends on the packaged baseline images, not the old App Quality or dist ZIPs",()=>{
 const entry=create();
 assert.equal(evaluateBaselineReuse(entry,{scenario,validity},{now:Date.parse("2027-03-14T17:00:00Z"),artifactAvailability:availability}).state,"REUSED_VALID");
 assert.equal(evaluateBaselineReuse(entry,{scenario,validity},{now:Date.parse("2026-12-15T00:00:00Z"),artifactAvailability:{baseline_memory:false}}).state,"EXPIRED");
 const unbundled=create();
 delete unbundled.evidence.screenshots[0].memory_path;
 assert.equal(evaluateBaselineReuse(unbundled,{scenario,validity},{now:Date.parse("2026-12-15T00:00:00Z"),artifactAvailability:availability}).state,"EXPIRED");
});
test("open findings require review instead of reusing a passing test",()=>{
 assert.equal(evaluateBaselineReuse(create(),{scenario,validity},{now:Date.parse("2026-12-15T00:00:00Z"),artifactAvailability:availability,openFindingIds:["DT-7"]}).state,"REVIEW_REQUIRED");
});
test("missing baselines and malformed current fingerprints remain explicit",()=>{
 assert.equal(evaluateBaselineReuse(null,{scenario,validity}).state,"NOT_RUN");
 assert.equal(evaluateBaselineReuse(create(),{scenario,validity:{...validity,fixture_sha256:"bad"}},{now:Date.parse("2026-12-15T00:00:00Z"),artifactAvailability:availability}).state,"BLOCKED");
});
test("index replaces old scenario memory with only the newest baseline",()=>{
 const first=create();
 const index=createBaselineIndex([first],"2026-12-14T17:01:00Z");
 assert.equal(appendBaselineEntry(index,first).appended,false);
 const second=create();
 second.identity.run_id=755;
 second.recorded_at="2026-12-15T17:01:00Z";
 second.evidence.app_quality_artifact.id=9003;
 second.evidence.app_quality_artifact.producer.run_id=755;
 second.evidence.tested_dist_artifact.id=9004;
 second.evidence.tested_dist_artifact.producer.run_id=755;
 const appended=appendBaselineEntry(index,second);
 assert.equal(appended.appended,true);
 assert.equal(appended.replaced,1);
 assert.equal(appended.index.entries.length,1);
 assert.equal(appended.index.entries[0].identity.run_id,755);
});
test("reuse planning reports per-scenario state and full mode invalidates every unit",()=>{
 const entry=create();
 const registry={visual_scenarios:[{id:scenario.id}],state_coverage:[{id:"home.student.profile"}]};
 const currentByScenario={[scenario.id]:{scenario,validity}};
 const index=createBaselineIndex([entry]);
 const avail={baseline_memory:true,[9001]:true,[9002]:true};
 const normal=planBaselineReuse({registry,index,currentByScenario,now:Date.parse("2026-12-15T00:00:00Z"),artifactAvailability:avail});
 assert.deepEqual(normal.scenarios.map(x=>x.state),["REUSED_VALID","NOT_RUN"]);
 const full=planBaselineReuse({registry,index,currentByScenario,forceFull:true,now:Date.parse("2026-12-15T00:00:00Z"),artifactAvailability:avail});
 assert.deepEqual(full.scenarios.map(x=>x.state),["INVALIDATED","INVALIDATED"]);
});
