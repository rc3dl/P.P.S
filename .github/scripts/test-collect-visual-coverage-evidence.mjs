import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {collectCoverage} from "./collect-visual-coverage-evidence.mjs";

function fixture(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"pps-visual-proof-"));
 const v={id:"mobile-360",name:"mobile-360",width:360,height:640};
 const stress={id:"mobile-narrow-320",name:"mobile-narrow-320",width:320,height:640};
 const registry={
  reference_viewports:[v],stress_viewports:[stress],
  visual_scenarios:[{id:"visual-one",route_id:"home",role:"guest",module:"home",state:"default",fixture_id:"default",test_file:"tests/e2e/visual-module-coverage.spec.js",test_name:"visual test",capture_name:"guest-home",viewport_ids:[v.id],stress_viewport_ids:[stress.id]}],
  state_coverage:[{id:"state-one",route_id:"home",role:"guest",module:"home",state:"empty",fixture_id:"empty",test_file:"tests/e2e/product-workflows.spec.js",test_name:"functional test"}]
 };
 const results={stats:{expected:2,unexpected:0,flaky:0,skipped:0},suites:[
  {title:"visual-module-coverage.spec.js",file:"visual-module-coverage.spec.js",specs:[{file:"visual-module-coverage.spec.js",title:"visual test",line:1,tests:[{status:"expected",results:[{status:"passed",duration:12}]}]}]},
  {title:"product-workflows.spec.js",file:"product-workflows.spec.js",specs:[{file:"product-workflows.spec.js",title:"functional test",line:2,tests:[{status:"expected",results:[{status:"passed",duration:8}]}]}]}
 ]};
 const shotRoot=path.join(root,"screenshots");fs.mkdirSync(shotRoot);
 for(const name of ["guest-home-mobile-360.png","guest-home-mobile-narrow-320.png"])fs.writeFileSync(path.join(shotRoot,name),"fixture image bytes "+name);
 return {root,registry,results,shotRoot};
}
test("real single-attempt test plus exact reference/stress captures becomes PASSED_CLEAN",()=>{
 const f=fixture();
 const result=collectCoverage({registry:f.registry,results:f.results,screenshotRoot:f.shotRoot,repository:"rc3dl/P.P.S",sha:"abc",runId:1,runNumber:1,runAttempt:1,jobName:"app-quality"});
 assert.equal(result.completion_status,"PASSED_CLEAN");
 assert.equal(result.scenarios.length,2);
 assert.equal(result.scenarios[0].status,"PASSED_CLEAN");
 assert.equal(result.scenarios[0].viewport_evidence.reference_count,1);
 assert.equal(result.scenarios[0].viewport_evidence.stress_count,1);
 assert.equal(result.scenarios[0].viewport_evidence.files.length,2);
 assert.equal(result.scenarios[1].status,"PASSED_CLEAN");
});
test("the evidence report accepts the exact source registry SHA-256",()=>{
 const f=fixture();
 const expected="a".repeat(64);
 const result=collectCoverage({registry:f.registry,results:f.results,screenshotRoot:f.shotRoot,registrySha256:expected});
 assert.equal(result.source.registry_sha256,expected);
});
test("test reference without actual Playwright test execution remains NOT_RUN",()=>{
 const f=fixture();f.results.suites[0].specs=[];
 const result=collectCoverage({registry:f.registry,results:f.results,screenshotRoot:f.shotRoot});
 assert.equal(result.scenarios[0].status,"NOT_RUN");
 assert.equal(result.completion_status,"INCOMPLETE");
});
test("a skipped test remains BLOCKED, even when screenshot files exist",()=>{
 const f=fixture();f.results.suites[0].specs[0].tests[0].results=[{status:"skipped"}];
 const result=collectCoverage({registry:f.registry,results:f.results,screenshotRoot:f.shotRoot});
 assert.equal(result.scenarios[0].status,"BLOCKED");
 assert.equal(result.completion_status,"REVIEW_REQUIRED");
});
test("a retried test is REVIEW_REQUIRED rather than PASSED_CLEAN",()=>{
 const f=fixture();f.results.suites[0].specs[0].tests[0].results=[{status:"failed"},{status:"passed"}];
 const result=collectCoverage({registry:f.registry,results:f.results,screenshotRoot:f.shotRoot});
 assert.equal(result.scenarios[0].status,"REVIEW_REQUIRED");
 assert.equal(result.scenarios[0].execution.retry_count,1);
});
test("a passing test without all expected screenshots is REVIEW_REQUIRED",()=>{
 const f=fixture();fs.unlinkSync(path.join(f.shotRoot,"guest-home-mobile-narrow-320.png"));
 const result=collectCoverage({registry:f.registry,results:f.results,screenshotRoot:f.shotRoot});
 assert.equal(result.scenarios[0].status,"REVIEW_REQUIRED");
 assert.equal(result.scenarios[0].viewport_evidence.missing,"guest-home-mobile-narrow-320.png");
});
test("strict mode reports an absent Playwright report as NOT_RUN and non-clean",()=>{
 const f=fixture();
 const result=collectCoverage({registry:f.registry,results:{suites:[]},resultsPresent:false,screenshotRoot:f.shotRoot});
 assert.equal(result.completion_status,"NOT_RUN");
 assert.equal(result.scenarios.every(s=>s.status==="NOT_RUN"),true);
});
