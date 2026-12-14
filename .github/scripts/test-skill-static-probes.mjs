import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const manifest=JSON.parse(fs.readFileSync(".github/skills/manifest.json","utf8"));
const source=fs.readFileSync(".github/scripts/skill-static-probes.mjs","utf8");
const skills=new Map(manifest.skills.map(skill=>[skill.id,skill]));
test("static probes are declared by the manifest and only target verified executable resources",()=>{
 assert.ok(Array.isArray(manifest.static_probe_contracts));
 assert.ok(manifest.static_probe_contracts.length>0);
 const ids=new Set();
 for(const contract of manifest.static_probe_contracts){
  const skill=skills.get(contract.skill_id);
  assert.ok(skill,"Unknown Skill "+contract.skill_id);
  assert.equal(skill.mode,"executable-toolkit");
  assert.ok(skill.required_paths.includes(contract.script),"Probe script must be manifest-verified: "+contract.skill_id+"/"+contract.script);
  assert.ok(["python3","sh"].includes(contract.command));
  assert.ok(Array.isArray(contract.args));
  assert.ok(Number.isInteger(contract.timeout_ms)&&contract.timeout_ms>=1000);
  const id=contract.skill_id+"/"+contract.probe_id;
  assert.ok(!ids.has(id),"Duplicate probe "+id);
  ids.add(id);
 }
});
test("all instruction Skills are dynamically derived from the manifest",()=>{
 const expected=manifest.skills.filter(skill=>["instruction-only","instruction-and-reference-data"].includes(skill.mode)).map(skill=>skill.id).sort();
 assert.equal(new Set(expected).size,expected.length);
 assert.ok(source.includes('manifest.skills'));
 assert.ok(source.includes('manifest.static_probe_contracts'));
 assert.ok(source.includes('"instruction-contract"'));
});
test("probe resource and concurrency policies are bounded",()=>{
 assert.ok(Number.isInteger(manifest.static_probe_policy.max_concurrency));
 assert.ok(manifest.static_probe_policy.max_concurrency>=1&&manifest.static_probe_policy.max_concurrency<=6);
 assert.ok(Number.isInteger(manifest.static_probe_policy.max_output_bytes));
 assert.ok(manifest.static_probe_policy.max_output_bytes>=1024);
});
