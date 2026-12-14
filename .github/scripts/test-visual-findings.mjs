import test from "node:test";
import assert from "node:assert/strict";
import { buildVisualReview, classifyVisualFinding } from "./visual-findings-review.mjs";

test("Spanish infinitive CTA labels are classified as English-verifier false positives", () => {
  const result = classifyVisualFinding({check:"copy-buttons",text:"Acceder con Google",sel:"button.canyon-google"},{language:"es"});
  assert.equal(result.classification,"false-positive");
  assert.match(result.reason,/infinitivo español/);
  const email = classifyVisualFinding({check:"copy-buttons",text:"Enviar código de acceso"},{language:"es"});
  assert.equal(email.classification,"false-positive");
});

test("fixed section-height and .wrap assumptions are not treated as P.P.S defects", () => {
  for (const check of ["section-height","one-section","container-edges","split-pair","one-heading"]) {
    const result = classifyVisualFinding({check,sel:"main#main-content > section"},{appStructure:"pps-react-spa"});
    assert.equal(result.classification,"not-applicable",check);
  }
});

test("real visual observations remain for human review", () => {
  for (const check of ["button-styles","heading-scale","section-air","hero-fill","section-tile"]) {
    const result = classifyVisualFinding({check,sel:"section.public-hub-section"},{appStructure:"pps-react-spa"});
    assert.equal(result.classification,"needs-human-review",check);
  }
});

test("canvas shape rate requires a measured performance benchmark", () => {
  const result = classifyVisualFinding({check:"effect-kind",msg:"435 shapes a second"});
  assert.equal(result.classification,"measurement-required");
});

test("card stagger is waived only when the native DOM confirms aligned card edges", () => {
  const passed = classifyVisualFinding(
    {check:"stagger",sel:"main .public-hub-grid"},
    {nativeLayout:{cardRowsAligned:true}}
  );
  assert.equal(passed.classification,"false-positive");
  const unresolved = classifyVisualFinding(
    {check:"stagger",sel:"main .public-hub-grid"},
    {nativeLayout:{cardRowsAligned:false}}
  );
  assert.equal(unresolved.classification,"needs-human-review");
});

test("decorative star artwork is not classified as clipped content text", () => {
  const result = classifyVisualFinding({check:"cut-text",text:"✳",sel:".public-hub-art-libre strong"});
  assert.equal(result.classification,"false-positive");
});

test("the original report counts are preserved and unsupported layout results are explicit", () => {
  const result = buildVisualReview({
    consistency:{widths:[{width:1440,findings:[{check:"copy-buttons",sev:"WARN",text:"Acceder con Google"}]}]},
    layoutCheck:{status:"partial-compatibility-structural-contract",compatibility_note:"expects .wrap and sections"},
    nativeLayout:{status:"passed"},
    canvasBenchmark:{viewports:[{assessment:"measured"}]}
  });
  assert.deepEqual(result.raw_consistency_counts,{findings:1,fail:0,warn:1});
  assert.equal(result.layout_checker.classification,"unsupported");
  assert.equal(result.native_layout_contract.status,"passed");
  assert.equal(result.canvas_benchmark.status,"measured");
  assert.equal(result.classified_counts["false-positive"],1);

  const skippedTemplateCheck = buildVisualReview({
    consistency:{widths:[]},
    layoutCheck:{status:"not-applicable",compatibility_note:"superseded by native contract"},
    nativeLayout:{status:"passed"},
    canvasBenchmark:{viewports:[{assessment:"measured"}]}
  });
  assert.equal(skippedTemplateCheck.layout_checker.classification,"not-applicable");
  assert.match(skippedTemplateCheck.layout_checker.note,/superseded by native contract/);
});
