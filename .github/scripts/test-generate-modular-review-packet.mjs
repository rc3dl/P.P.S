import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {resolveReviewEvidenceRoot} from "./generate-modular-review-packet.mjs";

test("finalizer sends the explicitly declared raw-evidence path to the collector",()=>{
 const root="/workspace/repo";
 assert.equal(
  resolveReviewEvidenceRoot("artifacts/raw-evidence",path.join(root,"artifacts/final-review")),
  path.join(root,"artifacts/raw-evidence")
 );
});
test("finalizer only uses the legacy nested evidence directory when no explicit path is provided",()=>{
 const output=path.join("/workspace/repo","artifacts/final-review");
 assert.equal(resolveReviewEvidenceRoot(null,output),path.join(output,"evidence"));
});
