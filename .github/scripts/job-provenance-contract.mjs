export const PROVENANCE_SCHEMA = 2;

export const PROVENANCE_IDENTITY_FIELDS = Object.freeze([
  "repository", "commit_sha", "run_id", "run_number", "run_attempt",
  "job_id", "job_name", "suite", "artifact_role", "artifact_name",
  "workflow_file", "workflow_ref", "workflow_sha", "workflow_blob_sha",
]);

export function validateProvenanceIdentity(provenance, expected) {
  const errors = [];
  if (!provenance || typeof provenance !== "object" || Array.isArray(provenance)) {
    return ["artifact-provenance.json must be an object"];
  }
  if (!expected || typeof expected !== "object" || Array.isArray(expected)) {
    return ["expected provenance identity must be an object"];
  }
  if (provenance.schema !== PROVENANCE_SCHEMA) errors.push("Artifact provenance mismatch: schema");
  for (const key of PROVENANCE_IDENTITY_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(expected, key) || expected[key] === undefined || expected[key] === null) {
      errors.push("Expected provenance identity is missing: " + key);
    } else if (provenance[key] !== expected[key]) {
      errors.push("Artifact provenance mismatch: " + key);
    }
  }
  const workflowFile = provenance.workflow_file;
  if (typeof workflowFile !== "string" ||
      !workflowFile.startsWith(".github/workflows/") ||
      workflowFile.includes("\\") ||
      workflowFile.split("/").some(part => !part || part === "." || part === "..") ||
      !/\.ya?ml$/i.test(workflowFile)) {
    errors.push("Artifact provenance workflow_file is invalid");
  }
  if (typeof provenance.workflow_ref !== "string" ||
      typeof provenance.repository !== "string" ||
      typeof workflowFile !== "string" ||
      !provenance.workflow_ref.startsWith(provenance.repository + "/" + workflowFile + "@")) {
    errors.push("Artifact provenance workflow_ref does not bind repository and workflow_file");
  }
  if (provenance.workflow_sha !== provenance.commit_sha) {
    errors.push("Artifact provenance workflow_sha does not match commit_sha");
  }
  if (typeof provenance.workflow_blob_sha !== "string" || !/^[0-9a-f]{40}$/.test(provenance.workflow_blob_sha)) {
    errors.push("Artifact provenance workflow_blob_sha is invalid");
  }
  return errors;
}

export function createProvenanceRecord({ repository, commitSha, workflowIdentity, metadata = {} }) {
  const record = {
    ...metadata,
    schema: PROVENANCE_SCHEMA,
    repository,
    commit_sha: commitSha,
    ...workflowIdentity,
  };
  const expected = {
    repository,
    commit_sha: commitSha,
    ...workflowIdentity,
    ...Object.fromEntries(PROVENANCE_IDENTITY_FIELDS
      .filter(key => Object.prototype.hasOwnProperty.call(metadata, key))
      .map(key => [key, metadata[key]])),
  };
  const errors = validateProvenanceIdentity(record, expected);
  if (errors.length) throw new Error(errors.join("; "));
  return record;
}
