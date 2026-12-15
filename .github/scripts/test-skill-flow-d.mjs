import test from "node:test";
import assert from "node:assert/strict";
import { classifyCommandExit, validateFlowDWorkflow } from "./skill-flow-d.mjs";

const expected = [
  "D.impeccable", "D.design-taste-frontend", "D.web-design-guidelines",
  "D.break-ui", "D.fix-layout-shift", "D.mobile-native",
  "D.improve-animations", "D.find-animation-opportunities",
  "D.animation-performance", "D.interrupt-ui", "D.review-animations",
  "D.emil-design-eng",
];

test("Flow D accepts only the exact ordered twelve-stage workflow contract", () => {
  const sequence = expected.map((step_id, index) => ({
    step_id, skill_id: step_id.slice(2),
    depends_on: index ? [expected[index - 1]] : [],
    consumes: ["exact build"], produces: ["evidence"], commands: ["read original Skill"],
  }));
  assert.equal(validateFlowDWorkflow({ id: "D", sequence }).count, 12);
  assert.deepEqual(validateFlowDWorkflow({ id: "D", sequence }).ordered_step_ids, expected);
});

test("Flow D rejects reordered or missing stages", () => {
  const sequence = expected.map((step_id) => ({
    step_id, skill_id: step_id.slice(2), depends_on: [], consumes: [], produces: [], commands: [],
  }));
  assert.throws(() => validateFlowDWorkflow({ id: "D", sequence: sequence.slice(1) }), /approved 12-stage contract/);
  assert.throws(() => validateFlowDWorkflow({ id: "B", sequence }), /workflow D/);
});

test("Flow D treats Impeccable exit code 2 as findings, not infrastructure failure", () => {
  assert.equal(classifyCommandExit(0), "executed");
  assert.equal(classifyCommandExit(2, null, [0, 2]), "executed-with-findings");
  assert.equal(classifyCommandExit(2), "execution-error");
  assert.equal(classifyCommandExit(127), "execution-error");
  assert.equal(classifyCommandExit(0, new Error("spawn failed")), "execution-error");
});
