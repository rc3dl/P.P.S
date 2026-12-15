import test from "node:test";
import assert from "node:assert/strict";
import {buildComparisonManifest,normalizeCurrentScreenshotPath,shouldRetainComparisonPair} from "./compact-visual-baseline-memory.mjs";

const hash=letter=>letter.repeat(64);

test("retains before/after images only while a changed scenario is review-pending",()=>{
 assert.equal(shouldRetainComparisonPair({changed:true,decision:"review-pending"}),true);
 assert.equal(shouldRetainComparisonPair({changed:true,decision:"baseline-promoted"}),false);
 assert.equal(shouldRetainComparisonPair({changed:true,decision:"clean-candidate"}),false);
 assert.equal(shouldRetainComparisonPair({changed:false,decision:"review-pending"}),false);
});
function entry(id,runId,recordedAt,viewport="mobile-390",sha=hash("a")){
 return {
  scenario_id:id,recorded_at:recordedAt,identity:{run_id:runId},
  evidence:{screenshots:[{viewport_id:viewport,path:"screens/"+id+".png",bytes:10,sha256:sha}]}
 };
}
test("comparison manifest pairs the previous image with the current viewport",()=>{
 const previous=[entry("home.guest.default",10,"2026-12-14T00:00:00Z","mobile-390",hash("a"))];
 const current=[{id:"home.guest.default",status:"PASSED_CLEAN",viewport_evidence:{files:[
  {viewport_id:"mobile-390",path:"test-results/home-mobile-390.png",bytes:10,sha256:hash("b")}
 ]}}];
 const result=buildComparisonManifest({previousEntries:previous,currentScenarios:current,currentRunId:11,completeAudit:true});
 assert.equal(result.length,1);
 assert.equal(result[0].changed,true);
 assert.equal(result[0].decision,"clean-candidate");
 assert.equal(result[0].previous_run_id,10);
 assert.equal(result[0].current_run_id,11);
});
test("identical screenshots are reported without manufacturing a visual delta",()=>{
 const previous=[entry("home.guest.default",10,"2026-12-14T00:00:00Z","mobile-390",hash("a"))];
 const current=[{id:"home.guest.default",status:"PASSED_CLEAN",viewport_evidence:{files:[
  {viewport_id:"mobile-390",path:"test-results/home-mobile-390.png",bytes:10,sha256:hash("a")}
 ]}}];
 const result=buildComparisonManifest({previousEntries:previous,currentScenarios:current,currentRunId:11,completeAudit:true});
 assert.equal(result[0].changed,false);
});
test("a failed or diagnostic scenario remains review-pending",()=>{
 const previous=[entry("home.guest.default",10,"2026-12-14T00:00:00Z","mobile-390",hash("a"))];
 const current=[{id:"home.guest.default",status:"REVIEW_REQUIRED",viewport_evidence:{files:[
  {viewport_id:"mobile-390",path:"test-results/home-mobile-390.png",bytes:10,sha256:hash("b")}
 ]}}];
 const result=buildComparisonManifest({previousEntries:previous,currentScenarios:current,currentRunId:11,completeAudit:false});
 assert.equal(result[0].decision,"review-pending");
});

test("normalizes collector-relative screenshot paths to the raw-evidence app-quality root",()=>{
 assert.equal(normalizeCurrentScreenshotPath("home.guest.default-mobile-390.png"),"test-results/visual-module-coverage/home.guest.default-mobile-390.png");
 assert.equal(normalizeCurrentScreenshotPath("test-results/visual-module-coverage/home.guest.default-mobile-390.png"),"test-results/visual-module-coverage/home.guest.default-mobile-390.png");
 assert.throws(()=>normalizeCurrentScreenshotPath("../../escape.png"),/unsafe|relative/i);
});
