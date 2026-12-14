import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {resolveReviewEvidenceRoot} from "./generate-modular-review-packet.mjs";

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
