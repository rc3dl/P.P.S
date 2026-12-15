import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  createBaselineEntry,
  buildValidityFingerprint
} from "./visual-baseline-memory.mjs";
import {
  mergeBaselineEntries,
  selectPriorBaselineProducer,
  validatePreviousBundle
} from "./persist-visual-baseline-index.mjs";

function hash(letter){return letter.repeat(64);}
function validEntry(runId,appArtifactId,distContentLetter="c"){
  const sourceSha=hash("a");
  const distContentSha=hash(distContentLetter);
  const screenshotBytes=Buffer.from("synthetic lossless screenshot bytes");
  const screenshotSha=crypto.createHash("sha256").update(screenshotBytes).digest("hex");
  const viewport={id:"mobile-390",width:390,height:844,dpr:1};
  const scenario={
    id:"home.guest.default",route_id:"home",role:"guest",module:"home",
    state:"public-read-only",fixture_id:"default",
    test_file:"tests/e2e/visual-module-coverage.spec.js",
    test_name:"Home guest viewport remains clean",
    evidence_kind:"visual",status:"PASSED_CLEAN",
    execution:{status:"PASSED_CLEAN",retry_count:0,attempts:[{status:"passed"}]},
    viewport_evidence:{status:"complete",expected_count:1,actual_count:1,files:[
      {viewport_id:viewport.id,path:"home-mobile-390.png",bytes:screenshotBytes.length,sha256:screenshotSha}
    ]}
  };
  const validity={
    registry_scenario_sha256:hash("1"),
    route_definition_sha256:hash("2"),
    fixture_sha256:hash("3"),
    dist_sha256:distContentSha,
    dependencies:[{path:"src/App.jsx",sha256:hash("4")},{path:"src/styles.css",sha256:hash("5")}],
    viewports:[viewport],
    runtime:{
      os:"ubuntu-24.04; Linux x64",architecture:"x64",node_version:"v22.23.5",
      playwright_version:"1.65.2",browser_name:"chromium",browser_version:"159.0.8154.6",
      browser_revision:"chromium-build-159.0.8154.6"
    },
    skills:[{id:"emil-design-eng",source_sha256:hash("6")}]
  };
  const producer={
    repository:"rc3dl/P.P.S",sha256:sourceSha,run_id:runId,run_number:runId,
    run_attempt:1,job_name:"app-quality",job_id:30000+runId
  };
  const expires="2027-01-13T18:22:00Z";
  const artifacts={
    app_quality:{
      id:appArtifactId,name:"pps-evidence-app-quality-"+runId,
      digest:"sha256:"+hash("7"),expires_at:expires,producer
    },
    tested_dist:{
      id:50000+runId,name:"pps-app-dist-"+runId,
      digest:"sha256:"+hash("8"),content_sha256:distContentSha,
      expires_at:expires,producer
    }
  };
  const entry=createBaselineEntry({
    scenario,validity,provenance:{
      ...producer,branch:"refs/heads/feat/full-skill-utilization",
      workflow:"rc3dl/P.P.S/.github/workflows/skills-audit.yml@refs/heads/feat/full-skill-utilization"
    },artifacts,recordedAt:"2026-12-14T18:22:00Z"
  });
  entry.audit_context={complete_audit:true};
  return entry;
}

test("merges only the newest baseline per scenario and preserves clean inherited scenarios",()=>{
  const first=validEntry(1,10);
  const second=validEntry(2,20);
  const other=validEntry(3,30);
  other.scenario_id="results.owner.default";
  const merged=mergeBaselineEntries([first,other],[first,second]);
  assert.equal(merged.length,2);
  assert.deepEqual(merged.map(item=>item.identity.run_id),[2,3]);
});

test("a diagnostic or incomplete run cannot replace a previous visual baseline",()=>{
  const previous=validEntry(3,30,"c");
  const diagnostic=validEntry(4,40,"d");
  diagnostic.audit_context={complete_audit:false};
  const merged=mergeBaselineEntries([previous],[diagnostic]);
  assert.equal(merged.length,1);
  assert.equal(merged[0].identity.run_id,3);
});

test("a complete clean run replaces a different fingerprint instead of retaining history",()=>{
  const first=validEntry(3,30,"c");
  const second=validEntry(4,40,"d");
  second.audit_context={complete_audit:true};
  assert.notEqual(first.fingerprint,second.fingerprint);
  const merged=mergeBaselineEntries([first],[second]);
  assert.equal(merged.length,1);
  assert.equal(merged[0].identity.run_id,4);
});

test("rejects an artifact index with the wrong run, branch, producer or bytes digest",()=>{
  const index={schema:1,entries:[],identity:{
    repository:"rc3dl/P.P.S",branch:"refs/heads/feat/test",
    source_sha256:hash("b"),run_id:77
  }};
  const indexBytes=Buffer.from(JSON.stringify(index));
  const run={
    id:77,run_number:7,run_attempt:1,head_sha:hash("a"),
    repository:"rc3dl/P.P.S",branch:"feat/test",ref:"refs/heads/feat/test",
    path:".github/workflows/skills-audit.yml",
    workflow_ref:"rc3dl/P.P.S/.github/workflows/skills-audit.yml@refs/heads/feat/test"
  };
  const artifact={
    id:900,name:"pps-visual-baseline-memory",workflow_run:{id:77},
    expired:false,expires_at:"2027-01-20T00:00:00Z"
  };
  const provenance={
    schema:1,repository:run.repository,ref:run.ref,branch:run.branch,
    run_id:77,run_number:7,run_attempt:1,source_sha256:run.head_sha,
    workflow_file:run.path,workflow_ref:run.workflow_ref,workflow_sha:run.head_sha,
    producer_job_id:800,producer_job_name:"finalize-review",
    artifact_name:artifact.name,index_sha256:crypto.createHash("sha256").update(indexBytes).digest("hex")
  };
  assert.throws(()=>validatePreviousBundle({index,provenance,run,artifact,indexBytes}),/index source mismatch/);

  const correct={...index,identity:{...index.identity,source_sha256:run.head_sha}};
  const correctBytes=Buffer.from(JSON.stringify(correct));
  provenance.index_sha256=crypto.createHash("sha256").update(correctBytes).digest("hex");
  assert.equal(validatePreviousBundle({index:correct,provenance,run,artifact,indexBytes:correctBytes}),true);

  provenance.index_sha256="0".repeat(64);
  assert.throws(()=>validatePreviousBundle({index:correct,provenance,run,artifact,indexBytes:correctBytes}),/content SHA-256/);
});


test("skips cancelled prior producers so the last known-good baseline can be inherited",()=>{
  const decision=selectPriorBaselineProducer([
    {name:"finalize-review",id:152022886269,conclusion:"cancelled"}
  ]);
  assert.equal(decision.eligible,false);
  assert.equal(decision.reason,"producer-not-successful");
  assert.equal(decision.producer.id,152022886269);
});

test("accepts only one successful prior baseline producer",()=>{
  const decision=selectPriorBaselineProducer([
    {name:"skills-probes",id:1,conclusion:"success"},
    {name:"finalize-review",id:152015816752,conclusion:"success"}
  ]);
  assert.equal(decision.eligible,true);
  assert.equal(decision.producer.id,152015816752);
});

test("blocks an ambiguous or missing prior baseline producer",()=>{
  assert.throws(()=>selectPriorBaselineProducer([]),/exactly one/);
  assert.throws(()=>selectPriorBaselineProducer([
    {name:"finalize-review",id:1,conclusion:"success"},
    {name:"finalize-review",id:2,conclusion:"success"}
  ]),/exactly one/);
});
