import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const registry=JSON.parse(fs.readFileSync(".github/quality/visual-surface-registry.json","utf8"));
const app=fs.readFileSync("src/App.jsx","utf8");
const admin=fs.readFileSync("src/admin/AdminDashboard.jsx","utf8");
const permissions=fs.readFileSync("src/lib/permissions.js","utf8");
const manifest=JSON.parse(fs.readFileSync(".github/skills/manifest.json","utf8"));
const roles=registry.roles.map(x=>x.id),routeIds=registry.routes.map(x=>x.id);
function strings(source){return [...source.matchAll(/"([^"]+)"/g)].map(x=>x[1]);}
function permissionMap(){
 const block=permissions.match(/export const ROLE_PERMISSIONS = Object\.freeze\(\{([\s\S]*?)\n\}\);/);
 assert.ok(block);
 const out={};
 for(const m of block[1].matchAll(/^\s{2}([a-z]+): Object\.freeze\(\[([\s\S]*?)\]\),?$/gm)) out[m[1]]=strings(m[2]);
 return out;
}
test("exactly eight reference viewports and the 320px stress viewport are distinct",()=>{
 const expected=[[360,640],[390,844],[430,932],[768,1024],[1024,768],[1366,768],[1440,900],[1920,1080]];
 assert.deepEqual(registry.reference_viewports.map(v=>[v.width,v.height]),expected);
 assert.equal(registry.reference_viewports.length,8);
 assert.deepEqual(registry.stress_viewports.map(v=>[v.width,v.height]),[[320,640]]);
 assert.ok(!registry.reference_viewports.some(v=>v.width===320));
 const ids=[...registry.reference_viewports,...registry.stress_viewports].map(v=>v.id);
 assert.equal(new Set(ids).size,9);
});
test("all base routes and voting/results categories match App.jsx",()=>{
 const valid=app.match(/const validPages = new Set\(\[([^\]]+)\]\)/);
 assert.ok(valid);
 assert.deepEqual([...new Set(registry.routes.map(r=>r.base_page))].sort(),strings(valid[1]).sort());
 const categories=app.match(/\["votaciones",\s*"resultados"\]\.includes\(nextPage\)\s*&&\s*\[([^\]]+)\]\.includes\(category\)/);
 assert.ok(categories);
 assert.deepEqual([...new Set(registry.routes.map(r=>r.category).filter(Boolean))].sort(),strings(categories[1]).sort());
 assert.equal(new Set(routeIds).size,routeIds.length);
});
test("roles, admin modules and role-specific module access match application permissions",()=>{
 const perms=permissionMap();
 assert.deepEqual(roles.slice().sort(),["admin","coowner","guest","owner","student"]);
 assert.deepEqual(Object.keys(perms).sort(),["admin","coowner","owner","student"]);
 const nav=admin.match(/const NAV_ITEMS = \[([\s\S]*?)\n\];/);
 assert.ok(nav);
 const ids=[...nav[1].matchAll(/\{\s*id:\s*"([^"]+)"/g)].map(x=>x[1]).sort();
 assert.deepEqual(registry.admin_modules.map(m=>m.id).sort(),ids);
 for(const role of roles){
  const expected=registry.admin_modules.filter(m=>(perms[role]||[]).some(cap=>m.capabilities.includes(cap))).map(m=>m.id).sort();
  assert.deepEqual((registry.admin_module_access[role]||[]).slice().sort(),expected);
 }
});
test("every route has an explicit access decision for every role",()=>{
 assert.deepEqual(Object.keys(registry.route_role_matrix).sort(),routeIds.slice().sort());
 for(const route of registry.routes){
  const matrix=registry.route_role_matrix[route.id];
  assert.deepEqual(Object.keys(matrix).sort(),roles.slice().sort());
  for(const role of roles) assert.ok(["allowed","denied"].includes(matrix[role].access),route.id+"/"+role);
 }
});
test("visual and state scenario registrations are not mistaken for executed coverage",()=>{
 const skillIds=new Set(manifest.skills.map(s=>s.id));
 const all=[...registry.visual_scenarios,...registry.state_coverage];
 const ids=all.map(s=>s.id);
 assert.equal(new Set(ids).size,ids.length);
 const referenceIds=new Set(registry.reference_viewports.map(v=>v.id));
 const stressIds=new Set(registry.stress_viewports.map(v=>v.id));
 for(const scenario of all){
  assert.ok(routeIds.includes(scenario.route_id),scenario.id);
  assert.ok(roles.includes(scenario.role),scenario.id);
  assert.ok(scenario.fixture_id&&scenario.test_file&&scenario.test_name,scenario.id);
  assert.ok(scenario.registration_status==="registered",scenario.id);
  assert.equal(scenario.status,"NOT_RUN",scenario.id+" must not claim execution before evidence collection");
  assert.ok(fs.existsSync(scenario.test_file),scenario.id+" missing test file");
  assert.ok(fs.readFileSync(scenario.test_file,"utf8").includes(scenario.test_name),scenario.id+" missing registered test title");
  for(const skill of scenario.skill_ids||[]) assert.ok(skillIds.has(skill),scenario.id+" unknown Skill "+skill);
  for(const viewport of scenario.viewport_ids||[]) assert.ok(referenceIds.has(viewport),scenario.id+" unknown reference viewport "+viewport);
  for(const viewport of scenario.stress_viewport_ids||[]) assert.ok(stressIds.has(viewport),scenario.id+" unknown stress viewport "+viewport);
  if(registry.visual_scenarios.includes(scenario)){
   assert.deepEqual(scenario.viewport_ids,registry.reference_viewports.map(v=>v.id),scenario.id+" reference coverage");
   assert.deepEqual(scenario.stress_viewport_ids,registry.stress_viewports.map(v=>v.id),scenario.id+" stress coverage");
   assert.ok(scenario.capture_name,scenario.id+" missing capture name");
  }
 }
});
test("pending and not-applicable scenarios remain explicitly unresolved",()=>{
 assert.deepEqual(registry.pending_scenarios.filter(s=>s.status==="pending").map(s=>s.id).sort(),
  ["break-ui.worst-case","layout-shift.audit","motion.audit","visual.baseline.memory"].sort());
 assert.ok(registry.pending_scenarios.filter(s=>s.status==="not-applicable").every(s=>s.reason));
});
test("strict mode refuses unfinished scenarios",()=>{
 if(process.argv.includes("--strict")) assert.deepEqual(registry.pending_scenarios.filter(s=>s.status==="pending").map(s=>s.id),[]);
});

test("every registered fixture is defined and every scenario declares its source dependency closure",()=>{
 const fixtureIds=new Set(registry.fixtures.map(item=>item.id));
 assert.equal(fixtureIds.size,registry.fixtures.length,"fixture IDs must be unique");
 const fixtureDefinitions=new Map(registry.fixtures.map(item=>[item.id,item]));
 for(const scenario of [...registry.visual_scenarios,...registry.state_coverage]){
  assert.ok(fixtureIds.has(scenario.fixture_id),scenario.id+" references an undefined fixture "+scenario.fixture_id);
  assert.ok(fixtureDefinitions.get(scenario.fixture_id).description?.trim(),scenario.id+" fixture needs a traceable description");
  assert.ok(Array.isArray(scenario.source_files)&&scenario.source_files.length>0,scenario.id+" must declare source_files for fingerprint closure");
  assert.equal(new Set(scenario.source_files).size,scenario.source_files.length,scenario.id+" source_files must not repeat");
  for(const source of scenario.source_files){
   assert.ok(!source.startsWith("/")&&!source.split("/").includes(".."),scenario.id+" source path must remain repository-relative");
   assert.ok(fs.existsSync(source),scenario.id+" source dependency does not exist: "+source);
  }
 }
});

test("schema-bound Break UI scenarios are registered with exact viewport capture coverage",()=>{
 const scenarios=registry.visual_scenarios.filter(item=>item.id.startsWith("break-ui."));
 assert.deepEqual(scenarios.map(item=>item.id).sort(),[
  "break-ui.owner.participants-worst-case",
  "break-ui.owner.proposals-worst-case",
  "break-ui.owner.vote-review-worst-case",
  "break-ui.student.voting-worst-case"
 ].sort());
 for(const scenario of scenarios){
  assert.equal(scenario.fixture_id,"visual-worst-case");
  assert.deepEqual(scenario.viewport_ids,registry.reference_viewports.map(item=>item.id));
  assert.deepEqual(scenario.stress_viewport_ids,registry.stress_viewports.map(item=>item.id));
  assert.ok(scenario.capture_name.startsWith("break-ui-"));
 }
});

test("Owner results edge-case coverage is a real visual scenario with all reference and stress captures",()=>{
 const scenario=registry.visual_scenarios.find(item=>item.id==="admin.owner.results-card-insets");
 assert.ok(scenario);
 assert.equal(scenario.fixture_id,"result-distribution-edge-cases");
 assert.equal(scenario.capture_name,"admin-owner-results-card-insets");
 assert.deepEqual(scenario.viewport_ids,registry.reference_viewports.map(item=>item.id));
 assert.deepEqual(scenario.stress_viewport_ids,registry.stress_viewports.map(item=>item.id));
 assert.ok(scenario.skill_ids.includes("break-ui"));
 assert.ok(scenario.source_files.includes("src/admin/AdminDashboard.css"));
 assert.equal(registry.state_coverage.some(item=>item.id==="admin.owner.results-card-insets"),false);
});
