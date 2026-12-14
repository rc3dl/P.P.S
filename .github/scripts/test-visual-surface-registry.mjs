import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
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
test("nine exact reference viewports are registered",()=>{
 const expected=[[320,640],[360,640],[390,844],[430,932],[768,1024],[1024,768],[1366,768],[1440,900],[1920,1080]];
 assert.deepEqual(registry.viewports.map(v=>[v.width,v.height]),expected);
 assert.equal(new Set(registry.viewports.map(v=>v.id)).size,9);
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
test("visual and state scenarios resolve to real tests and declared Skills",()=>{
 const skills=new Set(manifest.skills.map(s=>s.id)),viewports=new Set(registry.viewports.map(v=>v.id));
 const all=[...registry.visual_scenarios,...registry.state_coverage];
 const ids=all.map(s=>s.id);
 assert.equal(new Set(ids).size,ids.length);
 for(const scenario of all){
  assert.ok(routeIds.includes(scenario.route_id),scenario.id);
  assert.ok(roles.includes(scenario.role),scenario.id);
  assert.ok(scenario.fixture_id&&scenario.test_file&&scenario.test_name,scenario.id);
  assert.ok(fs.existsSync(scenario.test_file),scenario.id+" missing test");
  assert.ok(fs.readFileSync(scenario.test_file,"utf8").includes(scenario.test_name),scenario.id+" missing test title");
  for(const skill of scenario.skill_ids||[]) assert.ok(skills.has(skill),scenario.id+" unknown Skill "+skill);
  for(const viewport of scenario.viewport_ids||[]) assert.ok(viewports.has(viewport),scenario.id+" unknown viewport "+viewport);
 }
 for(const scenario of registry.visual_scenarios){
  assert.equal(scenario.viewport_ids.length,registry.viewports.length,scenario.id+" must cover nine viewports");
  assert.ok(scenario.capture_prefix&&fs.readFileSync(scenario.test_file,"utf8").includes(scenario.capture_prefix),scenario.id+" lacks screenshot capture");
 }
});
test("pending and not-applicable scenarios are explicit and strict mode refuses unfinished work",()=>{
 for(const scenario of registry.pending_scenarios){
  assert.ok(["pending","not-applicable"].includes(scenario.status));
  if(scenario.status==="not-applicable") assert.ok(scenario.reason);
 }
 if(process.argv.includes("--strict")) assert.deepEqual(registry.pending_scenarios.filter(s=>s.status==="pending").map(s=>s.id),[]);
});
