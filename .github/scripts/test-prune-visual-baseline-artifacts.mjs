import test from "node:test";
import assert from "node:assert/strict";
import {canPruneHistory,findCurrentReviewPacket,shouldPruneVisualArtifact,waitForCurrentReviewPacket} from "./prune-visual-baseline-artifacts.mjs";

test("prunes only replaceable visual-memory packages and retains original reports",()=>{
 assert.equal(shouldPruneVisualArtifact("pps-visual-baseline-memory"),true);
 assert.equal(shouldPruneVisualArtifact("pps-evidence-app-quality-881-attempt-1"),false);
 assert.equal(shouldPruneVisualArtifact("pps-evidence-skills-probes-881-attempt-1"),false);
 assert.equal(shouldPruneVisualArtifact("pps-skills-evidence-881"),false);
 assert.equal(shouldPruneVisualArtifact("pps-gpt6-review-packet-881"),false);
 assert.equal(shouldPruneVisualArtifact("pps-pages-candidate-881"),false);
 assert.equal(shouldPruneVisualArtifact("pps-app-dist-881-attempt-1"),false);
 assert.equal(shouldPruneVisualArtifact("pps-skills-bundle-881-attempt-1"),false);
 assert.equal(shouldPruneVisualArtifact("pps-evidence-security-static-881-attempt-1"),false);
});
test("only prunes history once a verified replacement exists on the same branch",()=>{
 assert.equal(canPruneHistory({currentBranch:"main",artifactBranch:"main",verifiedMemory:true,verifiedReview:true}),true);
 assert.equal(canPruneHistory({currentBranch:"feat/visual-memory-efficiency",artifactBranch:"main",verifiedMemory:true,verifiedReview:true}),false);
 assert.equal(canPruneHistory({currentBranch:"main",artifactBranch:"main",verifiedMemory:false,verifiedReview:true}),false);
 assert.equal(canPruneHistory({currentBranch:"main",artifactBranch:"main",verifiedMemory:true,verifiedReview:false}),false);
});


test("accepts only an unexpired GPT-6 packet attached to the exact current run",()=>{
 const artifacts=[
  {name:"pps-gpt6-review-packet-930",expired:false,workflow_run:{id:10}},
  {name:"pps-gpt6-review-packet-929",expired:false,workflow_run:{id:11}},
  {name:"pps-gpt6-review-packet-930-attempt-1",expired:true,workflow_run:{id:10}},
  {name:"pps-gpt6-review-packet-930-attempt-2",expired:false,workflow_run:{id:12}},
 ];
 assert.equal(findCurrentReviewPacket(artifacts,{runId:10,runNumber:930}),artifacts[0]);
 assert.equal(findCurrentReviewPacket(artifacts,{runId:12,runNumber:930}),artifacts[3]);
 assert.equal(findCurrentReviewPacket(artifacts,{runId:99,runNumber:930}),null);
});

test("retries eventual artifact-list visibility before refusing cleanup",async()=>{
 let reads=0,delays=0;
 const packet={name:"pps-gpt6-review-packet-931",expired:false,workflow_run:{id:20}};
 const result=await waitForCurrentReviewPacket({
  listArtifacts:async()=>{reads++;return reads<3?[]:[packet];},
  runId:20,runNumber:931,attempts:4,delayMs:10,
  sleep:async()=>{delays++;},
 });
 assert.equal(result,packet);
 assert.equal(reads,3);
 assert.equal(delays,2);
});

test("keeps cleanup fail-closed when the current review packet never appears",async()=>{
 let reads=0,delays=0;
 const result=await waitForCurrentReviewPacket({
  listArtifacts:async()=>{reads++;return [];},
  runId:20,runNumber:931,attempts:3,delayMs:10,
  sleep:async()=>{delays++;},
 });
 assert.equal(result,null);
 assert.equal(reads,3);
 assert.equal(delays,2);
});
