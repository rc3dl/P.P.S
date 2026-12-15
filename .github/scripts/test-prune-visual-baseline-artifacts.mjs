import test from "node:test";
import assert from "node:assert/strict";
import {canPruneHistory,shouldPruneVisualArtifact} from "./prune-visual-baseline-artifacts.mjs";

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
