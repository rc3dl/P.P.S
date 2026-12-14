import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PROVENANCE_SCHEMA, createProvenanceRecord, validateProvenanceIdentity } from "./job-provenance-contract.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(fs.readFileSync(path.join(here, "fixtures/job-provenance-v2.json"), "utf8"));
const identityKeys = [
  "repository", "commit_sha", "run_id", "run_number", "run_attempt", "job_id",
  "job_name", "suite", "artifact_role", "artifact_name", "workflow_file",
  "workflow_ref", "workflow_sha", "workflow_blob_sha",
];
const expected = Object.fromEntries(identityKeys.map((key) => [key, fixture[key]]));
const workflowKeys = ["workflow_file", "workflow_ref", "workflow_sha", "workflow_blob_sha"];
const workflowIdentity = Object.fromEntries(workflowKeys.map((key) => [key, fixture[key]]));
const metadata = Object.fromEntries(Object.entries(fixture).filter(([key]) =>
  !["schema", "repository", "commit_sha", ...workflowKeys].includes(key)
));

test("producer creates a schema-2 record accepted by the JavaScript consumer", () => {
  const record = createProvenanceRecord({
    repository: fixture.repository,
    commitSha: fixture.commit_sha,
    workflowIdentity,
    metadata,
  });
  assert.equal(record.schema, PROVENANCE_SCHEMA);
  assert.deepEqual(validateProvenanceIdentity(record, expected), []);
});

test("the shared v2 fixture is accepted by the JavaScript consumer", () => {
  assert.deepEqual(validateProvenanceIdentity(fixture, expected), []);
});

test("schema 1 and missing or changed workflow identity fields are rejected", () => {
  assert.ok(validateProvenanceIdentity({ ...fixture, schema: 1 }, expected).includes("Artifact provenance mismatch: schema"));
  for (const key of workflowKeys) {
    const missing = { ...fixture };
    delete missing[key];
    assert.ok(validateProvenanceIdentity(missing, expected).some((error) => error.includes(key)));
    assert.ok(validateProvenanceIdentity({ ...fixture, [key]: "wrong" }, expected).some((error) => error.includes(key)));
  }
});

test("workflow identity binds the commit and a real workflow blob SHA", () => {
  assert.ok(validateProvenanceIdentity({ ...fixture, workflow_sha: "d".repeat(40) }, expected).includes(
    "Artifact provenance mismatch: workflow_sha"
  ));
  assert.ok(validateProvenanceIdentity({ ...fixture, workflow_blob_sha: "invalid" }, expected).includes(
    "Artifact provenance workflow_blob_sha is invalid"
  ));
  assert.ok(validateProvenanceIdentity({ ...fixture, workflow_ref: "attacker/workflow.yml@refs/heads/main" }, expected).some(
    (error) => error.includes("workflow_ref")
  ));
});
