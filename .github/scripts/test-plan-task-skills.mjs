import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { normalizeSkillText } from "./skill-text-normalization.mjs";

const root=process.cwd();
const script=path.join(root,".github/scripts/plan-task-skills.mjs");
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"pps-skill-plan-"));
const manifest=JSON.parse(fs.readFileSync(path.join(root,".github/skills/manifest.json"),"utf8"));
const routing=JSON.parse(fs.readFileSync(path.join(root,".github/skills/task-routing.json"),"utf8"));
const skillsRoot=path.join(temp,"skills");
for(const skill of manifest.skills){
 const base=path.join(skillsRoot,skill.id);
 for(const relative of skill.required_paths){
  const target=path.join(base,relative);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  if(relative==="rules") fs.mkdirSync(target,{recursive:true});
  else fs.writeFileSync(target,"fixture");
 }
}
const packagePath=path.join(temp,"package.json");
fs.writeFileSync(packagePath,JSON.stringify({dependencies:{react:"19",vite:"7"}}));
function run(task,extra=[]){
 return spawnSync(process.execPath,[script,"--task",task,"--skills-root",skillsRoot,"--out",path.join(temp,"plan.json"),...extra],{encoding:"utf8",cwd:root});
}
function plan(task,extra=[]){
 const result=run(task,extra);
 assert.equal(result.status,0,result.stderr);
 return JSON.parse(fs.readFileSync(path.join(temp,"plan.json"),"utf8"));
}
test("manifest and routing cover every Skill exactly once",()=>{
 assert.equal(routing.skills.length,manifest.skills.length);
 assert.deepEqual(new Set(routing.skills.map(s=>s.id)),new Set(manifest.skills.map(s=>s.id)));
 assert.ok(routing.skills.every(s=>Array.isArray(s.triggers)&&s.triggers.length>0));
 for(const route of routing.skills){
  const normalized=route.triggers.map(normalizeSkillText);
  assert.equal(new Set(normalized).size,normalized.length,"Duplicate triggers in "+route.id);
 }
});
test("the four workflows preserve their exact nominal recipe order",()=>{
 const expected={
  A:["prototype","animate","break-ui","review-animations","learn-taste"],
  B:["improve-animations","find-animation-opportunities","remove-animations","animate","animation-performance"],
  C:["pick-ui-library","gestures","mobile-native","animation-performance"],
  D:["impeccable","design-taste-frontend","web-design-guidelines","break-ui","fix-layout-shift","mobile-native","improve-animations","find-animation-opportunities","animation-performance","interrupt-ui","review-animations","emil-design-eng"]
 };
 for(const workflow of routing.workflows){
  assert.deepEqual(workflow.sequence.map(s=>s.skill_id),expected[workflow.id]);
  const positions=new Map(workflow.sequence.map((s,i)=>[s.step_id,i]));
  for(const step of workflow.sequence) for(const dep of step.depends_on||[]) assert.ok(positions.get(dep)<positions.get(step.step_id));
 }
});
test("React task selects React best practices and emits required resource hashes",()=>{
 const p=plan("Improve React component rendering performance");
 assert.ok(p.skills.some(s=>s.id==="vercel-react-best-practices"));
 assert.ok(p.skills.find(s=>s.id==="vercel-react-best-practices").required_resources.every(r=>/^[a-f0-9]{64}$/.test(r.sha256)));
});
test("new interface selects the Build Something New recipe without auto-promotion",()=>{
 const p=plan("Build something new: create a new interface component");
 assert.deepEqual(p.selected_workflow_ids,["A"]);
 assert.deepEqual(p.workflow_steps.map(s=>s.skill_id),["prototype","animate","break-ui","review-animations","learn-taste"]);
 assert.match(p.workflow_steps[0].exit_criteria,/owner/);
 assert.equal(p.workflow_steps.find(s=>s.skill_id==="learn-taste").initial_status,"AWAITING_OWNER_APPROVAL");
});
test("existing app motion audit selects the Fix an Existing App recipe",()=>{
 const p=plan("Audit existing animations and improve the animations in this app");
 assert.deepEqual(p.selected_workflow_ids,["B"]);
 assert.deepEqual(p.workflow_steps.map(s=>s.skill_id),["improve-animations","find-animation-opportunities","remove-animations","animate","animation-performance"]);
 assert.equal(p.workflow_steps[0].mode,"read-only");
 assert.equal(p.workflow_steps[1].mode,"proposal");
 assert.ok(p.workflow_steps.find(s=>s.skill_id==="remove-animations").conflicts.includes("B.animate"));
});
test("mobile web task selects Build for Mobile without selecting Expo",()=>{
 const p=plan("Build for mobile: adapt this mobile web interface");
 assert.deepEqual(p.selected_workflow_ids,["C"]);
 assert.deepEqual(p.workflow_steps.map(s=>s.skill_id),["pick-ui-library","gestures","mobile-native","animation-performance"]);
 assert.equal(p.skills.some(s=>s.id==="animate-expo"),false);
});
test("product polish selects the full ordered product recipe",()=>{
 const p=plan("Polish existing app: complete visual audit of all pages and states");
 assert.deepEqual(p.selected_workflow_ids,["D"]);
 assert.deepEqual(p.workflow_steps.map(s=>s.skill_id),["impeccable","design-taste-frontend","web-design-guidelines","break-ui","fix-layout-shift","mobile-native","improve-animations","find-animation-opportunities","animation-performance","interrupt-ui","review-animations","emil-design-eng"]);
});
test("overlapping motion and product workflows deduplicate repeated execution steps",()=>{
 const p=plan("Polish existing app and audit existing animations");
 assert.deepEqual(p.selected_workflow_ids,["D","B"]);
 const ids=p.execution_steps.map(s=>s.skill_id);
 assert.equal(new Set(ids).size,ids.length);
 assert.equal(ids.filter(id=>id==="review-animations").length,1);
 assert.equal(ids.filter(id=>id==="mobile-native").length,1);
 const index=new Map(ids.map((id,i)=>[id,i]));
 assert.ok(index.get("impeccable")<index.get("design-taste-frontend"));
 assert.ok(index.get("design-taste-frontend")<index.get("web-design-guidelines"));
 assert.ok(index.get("web-design-guidelines")<index.get("break-ui"));
 assert.ok(index.get("break-ui")<index.get("fix-layout-shift"));
 assert.ok(index.get("fix-layout-shift")<index.get("mobile-native"));
 assert.ok(index.get("mobile-native")<index.get("improve-animations"));
 assert.ok(index.get("improve-animations")<index.get("find-animation-opportunities"));
 assert.ok(index.get("find-animation-opportunities")<index.get("remove-animations"));
 assert.ok(index.get("remove-animations")<index.get("animate"));
 assert.ok(index.get("animate")<index.get("animation-performance"));
 assert.ok(index.get("animation-performance")<index.get("interrupt-ui"));
 assert.ok(index.get("interrupt-ui")<index.get("review-animations"));
 assert.ok(index.get("review-animations")<index.get("emil-design-eng"));
 for(const step of p.execution_steps) for(const dependency of step.depends_on_skill_ids) assert.ok(index.get(dependency)<index.get(step.skill_id));
});
test("Spanish accents normalize for workflow routing",()=>{
 const p=plan("Realizar una auditoría visual integral y pulir el producto");
 assert.deepEqual(p.selected_workflow_ids,["D"]);
});
test("documentation-only and ambiguous tasks do not select the whole catalogue",()=>{
 const docs=plan("Update documentation for the release notes");
 assert.equal(docs.status,"needs-review");
 assert.equal(docs.selected_skill_count,0);
 const ambiguous=plan("Help me with this");
 assert.equal(ambiguous.status,"needs-review");
 assert.equal(ambiguous.selected_skill_count,0);
});
test("security tasks fail closed when no approved security Skill route exists",()=>{
 const result=run("Review security and authorization contracts");
 assert.equal(result.status,1);
 const p=JSON.parse(fs.readFileSync(path.join(temp,"plan.json"),"utf8"));
 assert.equal(p.status,"blocked");
});
test("Expo and Sonner Skills are marked not applicable in this React/Vite project",()=>{
 const p=plan("Use Expo animation and Sonner toast in this app");
 const expo=p.skills.find(s=>s.id==="animate-expo");
 const sonner=p.skills.find(s=>s.id==="ask-sonner");
 assert.equal(expo.status,"NOT_APPLICABLE");
 assert.equal(sonner.status,"NOT_APPLICABLE");
 assert.match(expo.applicability_reason,/React\/Vite/);
 assert.match(sonner.applicability_reason,/Sonner is not present/);
});
test("missing required resources block the plan",()=>{
 const broken=path.join(temp,"broken");
 fs.mkdirSync(broken,{recursive:true});
 const result=spawnSync(process.execPath,[script,"--task","Polish existing app","--skills-root",broken],{encoding:"utf8",cwd:root});
 assert.equal(result.status,1);
 assert.match(result.stdout,/BLOCKED_MISSING_RESOURCES/);
});
test("full catalogue selection is explicit and derives its count from the manifest",()=>{
 const p=plan("Complete engineering audit",["--all"]);
 assert.equal(p.selected_skill_count,manifest.skills.length);
 assert.equal(p.manifest_skill_count,manifest.skills.length);
 assert.deepEqual(p.selected_workflow_ids,["D"]);
 assert.equal(p.workflows.length,1);
 assert.equal(routing.workflows.find(w=>w.id==="D").full_audit_entrypoint,true);
 assert.equal(p.routing.force_all,true);
});
test("task identity is stable for the same task and repository state",()=>{
 const a=plan("Polish existing app",["--branch","feat/full-skill-utilization","--head","abc123"]);
 const b=plan("Polish existing app",["--branch","feat/full-skill-utilization","--head","abc123"]);
 assert.equal(a.task_id,b.task_id);
 assert.equal(a.branch,"feat/full-skill-utilization");
 assert.equal(a.starting_head,"abc123");
});
test("short trigger matching uses whole tokens, not substrings",()=>{
 const p=plan("Build a React application and run tests");
 assert.equal(p.skills.some(s=>s.id==="frontend-design"),false);
});
test("Unicode normalization handles NFC and NFD Spanish text",()=>{
 assert.equal(normalizeSkillText("diseño"),normalizeSkillText("disen\u0303o"));
 assert.equal(normalizeSkillText("a\u1AB0"),"a");
});

test("Spanish plural motion request selects the existing-app motion recipe",()=>{
 const p=plan("Mejora las animaciones del hero");
 assert.deepEqual(p.selected_workflow_ids,["B"]);
 assert.deepEqual(p.workflow_steps.map(s=>s.skill_id),["improve-animations","find-animation-opportunities","remove-animations","animate","animation-performance"]);
});
test("slow mobile animations retain both motion and mobile expertise without rebuilding the mobile stack",()=>{
 const p=plan("Las animaciones se sienten lentas en el celular");
 assert.deepEqual(p.selected_workflow_ids,["B"]);
 assert.ok(p.skills.some(s=>s.id==="mobile-native"));
 assert.ok(p.skills.some(s=>s.id==="animation-performance"));
 assert.deepEqual(p.workflow_steps.map(s=>s.skill_id),["improve-animations","find-animation-opportunities","remove-animations","animate","animation-performance"]);
});
test("natural Spanish small-screen layout correction selects the mobile recipe",()=>{
 const p=plan("Corrige el diseño en pantallas pequeñas");
 assert.deepEqual(p.selected_workflow_ids,["C"]);
 assert.ok(p.skills.some(s=>s.id==="mobile-native"));
});
test("Spanish mobile navigation request selects the mobile recipe",()=>{
 const p=plan("Haz que el menú funcione mejor en móvil");
 assert.deepEqual(p.selected_workflow_ids,["C"]);
});
test("table export request stays in semantic review instead of loading frontend Skills",()=>{
 const p=plan("Agrega un botón para exportar la tabla");
 assert.equal(p.status,"needs-review");
 assert.equal(p.selected_skill_count,0);
});
test("Spanish security shorthand remains fail-closed",()=>{
 const result=run("Audita las políticas RLS");
 assert.equal(result.status,1);
 const p=JSON.parse(fs.readFileSync(path.join(temp,"plan.json"),"utf8"));
 assert.equal(p.status,"blocked");
});
test("visual Spanish requests select design review rather than an unrelated full workflow",()=>{
 const p=plan("Revisa visualmente el panel administrativo");
 assert.ok(p.skills.some(s=>s.id==="impeccable"));
 assert.ok(p.skills.some(s=>s.id==="design-taste-frontend"));
 assert.equal(p.selected_workflow_ids.length,0);
});
test("reduced motion phrasing selects the subtractive motion Skill",()=>{
 const p=plan("Comprueba el movimiento con reducción de movimiento");
 assert.ok(p.skills.some(s=>s.id==="remove-animations"));
});
test("Spanish conjugations, plurals and elongated typo classify intent, object and platform",()=>{
 const p=plan("Inspecciona visualmente y optmizaaaar todos los módulos de la interfaz en pantallas móviles");
 assert.deepEqual(p.selected_workflow_ids,["D"]);
 assert.ok(p.skills.some(s=>s.id==="impeccable"));
 assert.ok(p.skills.some(s=>s.id==="design-taste-frontend"));
 assert.ok(p.skills.some(s=>s.id==="emil-design-eng"));
 assert.ok(p.task_classification.intents.includes("audit"));
 assert.ok(p.task_classification.intents.includes("optimize"));
 assert.ok(p.task_classification.objects.includes("module"));
 assert.ok(p.task_classification.objects.includes("interface"));
 assert.deepEqual(p.task_classification.platforms,["web","mobile"]);
 assert.equal(p.task_classification.language,"es");
 assert.equal(p.task_classification.scope,"complete");
});
test("Spanish interaction synonyms select Emil Design Engineering",()=>{
 const p=plan("Evaluar interacciones y microinteracciones del panel");
 assert.ok(p.skills.some(s=>s.id==="emil-design-eng"));
 assert.ok(p.task_classification.intents.includes("audit"));
 assert.ok(p.task_classification.objects.includes("admin-panel"));
 assert.ok(p.task_classification.objects.includes("interaction"));
});
test("Spanish plural motion review composes the full product audit and motion recipe",()=>{
 const p=plan("Auditoria visual integral y revisar animaciones y canvas en los celulares");
 assert.deepEqual(p.selected_workflow_ids,["D","B"]);
 const ids=p.execution_steps.map(s=>s.skill_id);
 assert.equal(new Set(ids).size,ids.length);
 for(const id of ["impeccable","design-taste-frontend","web-design-guidelines","break-ui","fix-layout-shift","mobile-native","improve-animations","find-animation-opportunities","remove-animations","animate","animation-performance","interrupt-ui","review-animations","emil-design-eng"])
  assert.ok(ids.includes(id),"Missing composed Skill "+id);
});
test("Spanish permissions and authentication synonyms retain fail-closed security",()=>{
 const result=run("Inspecciona los permisos y la autenticación de acceso");
 assert.equal(result.status,1);
 const p=JSON.parse(fs.readFileSync(path.join(temp,"plan.json"),"utf8"));
 assert.equal(p.status,"blocked");
});
test("ambiguous Spanish requests remain in needs-review without loading the catalogue",()=>{
 const p=plan("Ayúdame con esto");
 assert.equal(p.status,"needs-review");
 assert.deepEqual(p.selected_workflow_ids,[]);
});
