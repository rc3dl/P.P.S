import test from "node:test";
import assert from "node:assert/strict";
import { evaluateStaticSkillProbeExecution } from "./static-skill-probe-contract.mjs";

const manifest = {
  static_probe_policy: { max_concurrency: 2 },
  static_probe_contracts: [
    { skill_id: "webapp-testing", probe_id: "smoke" },
    { skill_id: "impeccable", probe_id: "lint" }
  ],
  skills: [
    { id: "webapp-testing", mode: "executable-toolkit" },
    { id: "impeccable", mode: "executable-toolkit" },
    { id: "emil-design-eng", mode: "instruction-only" }
  ]
};
const prerequisites = {
  install: "success", verification: "success", bundle: "success",
  bundle_upload: "success", bundle_capture: "success"
};
const report = {
  schema: 2, max_concurrency: 2, executable_probe_count: 2,
  instruction_contract_count: 1,
  executable_probe_ids: ["impeccable/lint", "webapp-testing/smoke"],
  instruction_contract_ids: ["emil-design-eng"], execution_errors: [],
  results: [
    { skill: "webapp-testing", probe: "smoke", status: "executed" },
    { skill: "impeccable", probe: "lint", status: "executed-with-findings" },
    { skill: "emil-design-eng", probe: "instruction-contract", status: "readable-instructions-gpt6-required" }
  ]
};

test("records skipped probes as NOT_RUN when a required producer prerequisite did not succeed", () => {
  const result = evaluateStaticSkillProbeExecution({
    prerequisites: { ...prerequisites, verification: "skipped", bundle: "skipped" },
    probeOutcome: "skipped", report: null, manifest
  });
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.coverage_claimed, false);
  assert.equal(result.reason, "prerequisite-not-successful");
  assert.deepEqual(result.incomplete_prerequisites, [
    { name: "verification", outcome: "skipped" },
    { name: "bundle", outcome: "skipped" }
  ]);
  assert.equal("results" in result, false);
});

test("records an explicitly skipped probe step as NOT_RUN without claiming coverage", () => {
  const result = evaluateStaticSkillProbeExecution({
    prerequisites, probeOutcome: "skipped", report: null, manifest
  });
  assert.equal(result.status, "NOT_RUN");
  assert.equal(result.coverage_claimed, false);
  assert.equal(result.reason, "probe-step-skipped");
});

test("preserves a started probe failure as FAILED rather than converting it to NOT_RUN", () => {
  const result = evaluateStaticSkillProbeExecution({
    prerequisites, probeOutcome: "failure", report, manifest
  });
  assert.equal(result.status, "FAILED");
  assert.equal(result.coverage_claimed, false);
  assert.equal(result.reason, "probe-step-failure");
});

test("accepts complete manifest-matching probe evidence", () => {
  const result = evaluateStaticSkillProbeExecution({
    prerequisites, probeOutcome: "success", report, manifest
  });
  assert.equal(result.status, "EXECUTED");
  assert.equal(result.coverage_claimed, true);
  assert.equal(result.executable_probe_count, 2);
  assert.equal(result.instruction_contract_count, 1);
  assert.equal(result.finding_probe_count, 1);
});

test("fails closed when a successful probe step has no report", () => {
  const result = evaluateStaticSkillProbeExecution({
    prerequisites, probeOutcome: "success", report: null, manifest
  });
  assert.equal(result.status, "FAILED");
  assert.equal(result.coverage_claimed, false);
  assert.match(result.error, /invalid schema/);
});

test("fails closed on missing probe results or execution errors", () => {
  const incomplete = { ...report, results: report.results.slice(0, 2) };
  const missing = evaluateStaticSkillProbeExecution({
    prerequisites, probeOutcome: "success", report: incomplete, manifest
  });
  assert.equal(missing.status, "FAILED");
  assert.equal(missing.coverage_claimed, false);

  const errors = { ...report, execution_errors: ["impeccable/lint: runtime failed"] };
  const failed = evaluateStaticSkillProbeExecution({
    prerequisites, probeOutcome: "success", report: errors, manifest
  });
  assert.equal(failed.status, "FAILED");
  assert.match(failed.error, /execution errors/);
});
