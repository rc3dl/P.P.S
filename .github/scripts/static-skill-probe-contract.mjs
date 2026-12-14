#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

function failed(reason, details = {}) {
  return { schema: 1, status: "FAILED", coverage_claimed: false, reason, ...details };
}
function exactIds(actual, expected) {
  return Array.isArray(actual) && actual.length === expected.length &&
    [...actual].sort().every((value, index) => value === expected[index]);
}
function validateExecutedReport(report, manifest) {
  if (!report || report.schema !== 2 || !Array.isArray(report.results) ||
      !Array.isArray(report.execution_errors) || !Array.isArray(manifest.static_probe_contracts) ||
      !Array.isArray(manifest.skills)) {
    throw new Error("Static Skill probe report or manifest has an invalid schema.");
  }
  const expectedProbes = manifest.static_probe_contracts
    .map(item => item.skill_id + "/" + item.probe_id).sort();
  const expectedInstructions = manifest.skills
    .filter(skill => ["instruction-only", "instruction-and-reference-data"].includes(skill.mode))
    .map(skill => skill.id).sort();
  const actualProbeResults = report.results.filter(item => item.probe !== "instruction-contract");
  const actualInstructionResults = report.results.filter(item => item.probe === "instruction-contract");
  const actualProbes = actualProbeResults.map(item => item.skill + "/" + item.probe).sort();
  const actualInstructions = actualInstructionResults.map(item => item.skill).sort();

  if (!exactIds(report.executable_probe_ids, expectedProbes) ||
      !exactIds(report.instruction_contract_ids, expectedInstructions) ||
      !exactIds(actualProbes, expectedProbes) ||
      !exactIds(actualInstructions, expectedInstructions)) {
    throw new Error("Static Skill probe coverage differs from the manifest contract.");
  }
  if (report.executable_probe_count !== expectedProbes.length ||
      report.instruction_contract_count !== expectedInstructions.length ||
      report.max_concurrency !== manifest.static_probe_policy?.max_concurrency) {
    throw new Error("Static Skill probe counts or concurrency differ from the manifest contract.");
  }
  if (report.execution_errors.length) {
    throw new Error("Static Skill probes contain execution errors: " + report.execution_errors.join("; "));
  }
  for (const item of actualProbeResults) {
    if (!["executed", "executed-with-findings"].includes(item.status)) {
      throw new Error("Probe did not complete: " + item.skill + "/" + item.probe + " (" + item.status + ").");
    }
  }
  for (const item of actualInstructionResults) {
    if (item.status !== "readable-instructions-gpt6-required") {
      throw new Error("Instruction-only Skill contract has an invalid execution status: " + item.skill + ".");
    }
  }
  return {
    executable_probe_count: expectedProbes.length,
    instruction_contract_count: expectedInstructions.length,
    finding_probe_count: actualProbeResults.filter(item => item.status === "executed-with-findings").length,
    execution_error_count: 0
  };
}

/** Skips never claim coverage; started failures and invalid/missing reports remain fail-closed. */
export function evaluateStaticSkillProbeExecution({ prerequisites, probeOutcome, report, manifest }) {
  const incomplete = Object.entries(prerequisites || {})
    .filter(([, outcome]) => outcome !== "success")
    .map(([name, outcome]) => ({ name, outcome: outcome || "skipped" }));
  if (incomplete.length) {
    return {
      schema: 1, status: "NOT_RUN", coverage_claimed: false,
      reason: "prerequisite-not-successful", incomplete_prerequisites: incomplete,
      probe_outcome: probeOutcome || "skipped"
    };
  }
  if (!probeOutcome || probeOutcome === "skipped") {
    return {
      schema: 1, status: "NOT_RUN", coverage_claimed: false,
      reason: "probe-step-skipped", incomplete_prerequisites: [],
      probe_outcome: probeOutcome || "skipped"
    };
  }
  if (probeOutcome !== "success") {
    return failed("probe-step-" + probeOutcome, { probe_outcome: probeOutcome });
  }
  try {
    return {
      schema: 1, status: "EXECUTED", coverage_claimed: true,
      reason: null, probe_outcome: probeOutcome,
      ...validateExecutedReport(report, manifest)
    };
  } catch (error) {
    return failed("invalid-or-incomplete-probe-evidence", {
      probe_outcome: probeOutcome, error: error.message
    });
  }
}

function readJson(file) { return JSON.parse(fs.readFileSync(file, "utf8")); }
function main() {
  const reportPath = path.resolve(process.argv[2] ||
    "artifacts/job-evidence/skills-integrity/static-probes/skill-static-probes.json");
  const recordPath = path.resolve(process.argv[3] ||
    "artifacts/job-evidence/skills-integrity/static-probes/static-probe-execution.json");
  const prerequisites = {
    install: process.env.PPS_INSTALL_OUTCOME || "skipped",
    verification: process.env.PPS_VERIFY_OUTCOME || "skipped",
    bundle: process.env.PPS_ASSEMBLE_OUTCOME || "skipped",
    bundle_upload: process.env.PPS_UPLOAD_OUTCOME || "skipped",
    bundle_capture: process.env.PPS_CAPTURE_OUTCOME || "skipped"
  };
  const probeOutcome = process.env.PPS_PROBE_OUTCOME || "skipped";
  let report = null, manifest = null;
  if (probeOutcome === "success") {
    try {
      report = readJson(reportPath);
      manifest = readJson(".github/skills/manifest.json");
    } catch (error) {
      const record = failed("probe-step-succeeded-with-unreadable-evidence", {
        probe_outcome: probeOutcome, error: error.message
      });
      fs.mkdirSync(path.dirname(recordPath), { recursive: true });
      fs.writeFileSync(recordPath, JSON.stringify(record, null, 2) + "\n");
      console.error("STATIC_SKILL_PROBE_CONTRACT " + JSON.stringify(record));
      process.exitCode = 1;
      return;
    }
  }
  const record = evaluateStaticSkillProbeExecution({ prerequisites, probeOutcome, report, manifest });
  fs.mkdirSync(path.dirname(recordPath), { recursive: true });
  fs.writeFileSync(recordPath, JSON.stringify(record, null, 2) + "\n");
  console.log("STATIC_SKILL_PROBE_CONTRACT " + JSON.stringify(record));
  if (record.status === "FAILED") process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) main();
