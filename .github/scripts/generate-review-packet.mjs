#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const args=process.argv.slice(2);
const finalized=args.includes("--finalize");
function option(name,fallback){
  const index=args.indexOf(name);
  return index>=0&&args[index+1]&&!args[index+1].startsWith("--")?args[index+1]:fallback;
}
const evidenceRoot=path.resolve(option("--evidence-root",finalized?"artifacts/raw-evidence":"artifacts"));
const outputRoot=path.resolve(option("--out-dir",finalized?"artifacts/final-review":"artifacts/skills-audit"));
const repo=process.env.GITHUB_REPOSITORY||"rc3dl/P.P.S";
const sha=process.env.GITHUB_SHA||"unknown";
const runId=Number(process.env.GITHUB_RUN_ID||0)||null;
const runNumber=Number(process.env.GITHUB_RUN_NUMBER||0)||null;
const attempt=Number(process.env.GITHUB_RUN_ATTEMPT||0)||null;
const event=process.env.GITHUB_EVENT_NAME||"unknown";
const ref=process.env.GITHUB_REF||"unknown";
const runUrl="https://github.com/"+repo+"/actions/runs/"+(runId||"unknown");
const apiBase=(process.env.GITHUB_API_URL||"https://api.github.com").replace(/\/+$/,"");
const token=process.env.GITHUB_TOKEN||"";

if(finalized && process.env.PPS_MODULAR_AUDIT==="true"){
 const { generateModularReviewPacket }=await import("./generate-modular-review-packet.mjs");
 await generateModularReviewPacket({
  evidenceRoot,outputRoot,repository:repo,sha,runId,runNumber,attempt,event,ref,runUrl
 });
 process.exit(0);
}
const auditJobName="Install Skills, run specialized probes and verify Chromium";

function json(file){try{return JSON.parse(fs.readFileSync(file,"utf8"));}catch{return null;}}
function exists(file){try{return fs.existsSync(file);}catch{return false;}}
function digest(file){return createHash("sha256").update(fs.readFileSync(file)).digest("hex");}
function directories(root,maxDepth=12){
 const out=[];
 function visit(dir,depth){
  if(depth>maxDepth)return;
  let entries=[];try{entries=fs.readdirSync(dir,{withFileTypes:true});}catch{return;}
  for(const entry of entries){
   if(!entry.isDirectory()||entry.isSymbolicLink())continue;
   const full=path.join(dir,entry.name);out.push(full);visit(full,depth+1);
  }
 }
 if(exists(root))visit(root,0);
 return out;
}
function locateAudit(root){
 const direct=path.join(root,"artifacts","skills-audit");
 if(exists(path.join(direct,"skills-install.json")))return direct;
 return directories(root).find(dir=>path.basename(dir)==="skills-audit"&&exists(path.join(dir,"skills-install.json")))||direct;
}
function locateSkills(root,ids){
 return directories(root).find(dir=>ids.every(id=>{
  const full=path.join(dir,id);
  try{const stat=fs.lstatSync(full);return stat.isDirectory()&&!stat.isSymbolicLink();}catch{return false;}
 }))||null;
}
function keyValues(file){
 const result={};if(!exists(file))return result;
 for(const line of fs.readFileSync(file,"utf8").split(/\r?\n/)){
  const index=line.indexOf("=");if(index<1)continue;
  const key=line.slice(0,index).trim();if(!(key in result))result[key]=line.slice(index+1).trim();
 }
 return result;
}
function inventory(root,maxFiles=3000){
 const files=[];let omitted=0;
 function visit(dir,relative,depth){
  if(depth>12)return;
  let entries=[];try{entries=fs.readdirSync(dir,{withFileTypes:true});}catch{return;}
  entries.sort((a,b)=>a.name.localeCompare(b.name));
  for(const entry of entries){
   const full=path.join(dir,entry.name),rel=relative?relative+"/"+entry.name:entry.name;
   if(entry.isSymbolicLink()){files.push({path:rel,type:"symlink-rejected"});continue;}
   if(entry.isDirectory()){visit(full,rel,depth+1);continue;}
   if(!entry.isFile())continue;
   if(files.length>=maxFiles){omitted++;continue;}
   let bytes=0;try{bytes=fs.statSync(full).size;}catch{continue;}
   const item={path:rel,bytes};
   if(bytes<=32*1024*1024){try{item.sha256=digest(full);}catch{}}
   else item.hash_note="over 32 MiB; hash omitted from inventory";
   files.push(item);
  }
 }
 if(exists(root))visit(root,"",0);
 return {files,count:files.length,omitted};
}
async function api(url){
 if(!token)throw new Error("GITHUB_TOKEN unavailable");
 const response=await fetch(url,{headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28","User-Agent":"pps-gpt6-review-packet"},signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw new Error("GitHub API "+response.status+" for "+url);
 return response.json();
}
async function apiList(url,key){
 const all=[];
 for(let page=1;page<=1000;page++){
  const separator=url.includes("?")?"&":"?";
  const body=await api(url+separator+"per_page=100&page="+page);
  const batch=Array.isArray(body)?body:body[key];
  if(!Array.isArray(batch))throw new Error("Unexpected collection response: "+url);
  all.push(...batch);if(batch.length<100)return all;
 }
 throw new Error("GitHub pagination exceeded 1000 pages; refusing incomplete inventory");
}
async function collect(){
 const result={ok:false,errors:[],run:null,jobs:[],artifacts:[]};
 if(!runId){result.errors.push("GITHUB_RUN_ID missing");return result;}
 try{
  const root=apiBase+"/repos/"+repo;
  const [run,jobs,artifacts]=await Promise.all([
   api(root+"/actions/runs/"+runId),
   apiList(root+"/actions/runs/"+runId+"/jobs","jobs"),
   apiList(root+"/actions/runs/"+runId+"/artifacts","artifacts")
  ]);
  result.ok=true;result.run=run;result.jobs=jobs;result.artifacts=artifacts;
 }catch(error){result.errors.push(String(error?.message||error));}
 return result;
}
function findStep(job,name){return(job?.steps||[]).find(item=>item.name===name)||null;}
function statusLabel(status){
 const values={
  executed:"Executed; process completed",
  "executed-with-findings":"Executed with findings; GPT-6 triage required",
  "execution-error":"Execution error",
  "partial-compatibility-structural-contract":"Partial compatibility; structural contract mismatch",
  "readable-instructions-gpt6-required":"Not executed; GPT-6 reading required",
  "executed-and-passed":"Executed and passed"
 };
 return values[status]||String(status||"not recorded");
}
function outputSummary(item){
 const stdout=String(item.stdout||"").trim();
 if(!stdout)return String(item.stderr||item.error||item.note||"No stdout recorded.").slice(0,300);
 return stdout.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).slice(-4).join(" | ").slice(0,300);
}

const skillManifest=json(".github/skills/manifest.json")||{};
const specs=Array.isArray(skillManifest.skills)?skillManifest.skills:[];
const ids=specs.map(item=>item.id);
const auditDir=locateAudit(evidenceRoot);
const install=json(path.join(auditDir,"skills-install.json"));
const verification=json(path.join(auditDir,"skills-verification.json"));
const probes=json(path.join(auditDir,"skill-probes.json"));
const gateSimulation=json(path.join(auditDir,"gate-simulation.json"));
const candidateReport=json(path.join(auditDir,"candidate-verification.json"));
const candidateManifest=keyValues(path.join(auditDir,"pages-artifact-manifest.txt"));
const installed=Array.isArray(install?.skills)?install.skills:[];
const verified=Array.isArray(verification?.skills)?verification.skills:[];
const probeResults=Array.isArray(probes?.results)?probes.results:[];
const skillsRoot=locateSkills(evidenceRoot,ids);
const evidenceFiles=inventory(evidenceRoot);
const apiData=await collect();
const auditJob=apiData.jobs.find(job=>job.name===auditJobName)||null;
const steps=auditJob?.steps||[];
const failed=steps.filter(item=>["failure","timed_out"].includes(item.conclusion));
const skipped=steps.filter(item=>item.conclusion==="skipped");
const success=steps.filter(item=>item.conclusion==="success");
const build=findStep(auditJob,"Build the unchanged P.P.S application");
const appE2E=findStep(auditJob,"Run the existing Chromium and Playwright E2E suite");
const pythonStep=findStep(auditJob,"Execute the original webapp-testing workflow with Python Playwright");
const probeStep=findStep(auditJob,"Run installed visual and design-tool probes against the built application");
const kgeTests=findStep(auditJob,"Validate Knowledge Graph core and multiproject fixtures");
const graphBuild=findStep(auditJob,"Build the P.P.S Knowledge Graph snapshot");
const explorer=findStep(auditJob,"Build and test the isolated Graph Explorer");
const evidenceName="pps-skills-evidence-"+(runNumber||"unknown");
const candidateName="pps-pages-candidate-"+(runNumber||"unknown");
const graphName="pps-knowledge-graph-"+(runId||"unknown")+"-"+(attempt||"unknown");
const candidateArtifact=apiData.artifacts.find(item=>item.name===candidateName&&!item.expired)||null;
const evidenceArtifact=apiData.artifacts.find(item=>item.name===evidenceName&&!item.expired)||null;
const graphArtifact=apiData.artifacts.find(item=>item.name===graphName&&!item.expired)||null;
const candidateVerified=Boolean(candidateReport&&candidateReport.status==="verified"&&
 candidateReport.repository===repo&&candidateReport.commit_sha===sha&&
 Number(candidateReport.audit_run_id)===Number(runId)&&Number(candidateReport.audit_run_attempt)===Number(attempt)&&
 candidateArtifact&&String(candidateReport.artifact_id)===String(candidateArtifact.id)&&
 candidateReport.artifact_digest===candidateArtifact.digest&&
 candidateReport.manifest_sha256===candidateManifest.MANIFEST_SHA256);
const buildGenerated=build?.conclusion==="success";
const appBuildTested=Boolean(buildGenerated&&appE2E?.conclusion==="success"&&pythonStep?.conclusion==="success"&&probeStep?.conclusion==="success");
const completeAuditTested=Boolean(appBuildTested&&kgeTests?.conclusion==="success"&&graphBuild?.conclusion==="success"&&explorer?.conclusion==="success");
const auditConclusion=auditJob?.conclusion||"unavailable";
const candidateEligible=Boolean(auditConclusion==="success"&&completeAuditTested&&candidateVerified);
const totalSkills=specs.length||verification?.total||10;
const installedCount=install?.skills_installed??installed.length;
const verifiedCount=verification?.installed_count??verified.filter(item=>item.status==="installed-and-integrity-verified").length;
const pendingInstructions=verified.filter(item=>{
 const spec=specs.find(candidate=>candidate.id===item.id);
 return spec&&["instruction-only","instruction-and-reference-data"].includes(spec.mode);
});
const probeCounts={};
for(const item of probeResults){const state=item.status||"unknown";probeCounts[state]=(probeCounts[state]||0)+1;}
const artifactList=apiData.artifacts.map(item=>({
 name:item.name,id:item.id,bytes:item.size_in_bytes,digest:item.digest||null,expired:Boolean(item.expired),
 created_at:item.created_at||null,expires_at:item.expires_at||null
}));
const generatedAt=new Date().toISOString();
const identity={
 repository:repo,owner:repo.split("/")[0],sha,ref,event,
 workflow_name:"P.P.S Skills and Quality Audit",workflow_run_url:runUrl,
 run_id:runId,run_number:runNumber,run_attempt:attempt,
 workflow_status_when_packet_generated:apiData.run?.status||"unavailable",
 audit_job_name:auditJobName,audit_job_conclusion:auditConclusion,generated_at:generatedAt
};
const report={
 schema:2,generated_at:generatedAt,identity,
 audit:{
  build_generated:Boolean(buildGenerated),app_build_tested:Boolean(appBuildTested),
  complete_audit_tested:Boolean(completeAuditTested),candidate_verified:candidateVerified,
  candidate_eligible:candidateEligible,gpt6_semantic_review:"pending",
  audit_approved:false,publication_authorized:false,
  deployment:"disabled fail-closed interlock; not executed"
 },
 skills:{
  total:totalSkills,installed:installedCount,integrity_verified:verifiedCount,
  pending_instruction_review:pendingInstructions.map(item=>item.id),
  executable_toolkits:specs.filter(item=>item.mode==="executable-toolkit").map(item=>item.id),
  probes:probeResults.length,probe_counts_by_status:probeCounts
 },
 step_counts:{total:steps.length,success:success.length,failure:failed.length,skipped:skipped.length},
 failed_steps:failed.map(item=>({number:item.number,name:item.name,conclusion:item.conclusion})),
 skipped_steps:skipped.map(item=>({number:item.number,name:item.name})),
 artifacts:artifactList,candidate_verification:candidateReport||{status:"not generated"},
 gate_simulation:gateSimulation||{status:"not run"},
 evidence_files:evidenceFiles,github_api:{ok:apiData.ok,errors:apiData.errors}
};

const lines=[];
const add=value=>lines.push(value);
add("# P.P.S — GPT-6 final engineering review packet");
add("");
add("> Generated by a read-only finalizer after the audit job reached a terminal result. The overall workflow remains in progress until this finalizer uploads the packet; confirm its final conclusion on GitHub before recording an approval.");
add("");
add("## 1. Repository and execution identity");
add("");
for(const [key,value] of Object.entries(identity))add("- "+key+": "+value);
add("");
add("## 2. Audit result and distinct release states");
add("");
add("- Build generated: "+(buildGenerated?"YES":"NO / NOT CONFIRMED"));
add("- App build tested (E2E + Python Playwright + probes): "+(appBuildTested?"YES":"NO / INCOMPLETE"));
add("- Complete audit tested (app + KGE + Explorer): "+(completeAuditTested?"YES":"NO / INCOMPLETE"));
add("- Candidate independently verified: "+(candidateVerified?"YES":"NO"));
add("- Candidate eligible for approval consideration: "+(candidateEligible?"YES":"NO"));
add("- GPT-6 semantic review: PENDING");
add("- Audit approved: NO");
add("- Publication authorized: NO");
add("- Deploy: DISABLED INTERLOCK; NOT EXECUTED");
add("");
add("Build generated, build tested, candidate verified, candidate eligible, audit approved and publication authorized are different states. This packet is not an approval.");
add("");
add("## 3. Jobs, failures, omissions and audit steps");
add("");
if(!auditJob)add("- Audit job was not returned by the GitHub API.");
else add("- Audit job: "+auditJob.name+" — "+auditConclusion+" — ID "+auditJob.id+" — "+runUrl+"/job/"+auditJob.id);
add("");
add("### Failed or timed-out steps");
if(failed.length)for(const item of failed)add("- #"+item.number+" "+item.name+" — "+item.conclusion);else add("- None recorded.");
add("");
add("### Skipped steps");
if(skipped.length)for(const item of skipped)add("- #"+item.number+" "+item.name);else add("- None recorded.");
add("");
add("### Complete step inventory");
for(const item of steps)add("- ["+(item.conclusion||item.status||"unknown")+"] #"+item.number+" "+item.name);
add("");
add("## 4. Skills — pinned identity, resources and integrity");
add("");
add("Installed "+installedCount+"/"+totalSkills+"; integrity verified "+verifiedCount+"/"+totalSkills+". Instruction-only Skills are not reported as executed.");
add("");
for(const spec of specs){
 const source=installed.find(item=>item.id===spec.id);
 const check=verified.find(item=>item.id===spec.id);
 const resourceChecks=check?.resource_checks||[];
 const fileManifest=source?.file_manifest||[];
 add("### "+spec.id);
 add("- Mode: "+spec.mode);
 add("- Pinned origin: "+spec.repo+"@"+spec.ref);
 add("- Source path: "+spec.source_path);
 add("- Install status: "+(source?.status||"missing"));
 add("- Integrity status: "+(check?.status||"not verified"));
 add("- Frontmatter name: declared "+spec.declared_name+"; observed "+(check?.declared_name||"unavailable"));
 add("- Required resources:");
 for(const resource of spec.required_paths||[]){
  const found=resourceChecks.find(item=>item.path===resource);
  add("  - ["+(found?.exists?"x":" ")+"] "+resource);
 }
 add("- Pinned source file inventory ("+fileManifest.length+" files):");
 if(fileManifest.length)for(const file of fileManifest)add("  - "+file.path+" · "+file.bytes+" bytes · SHA-256 "+file.sha256);
 else add("  - Source file inventory unavailable.");
 if(spec.dependencies?.length)add("- Dependencies: "+spec.dependencies.join("; "));
 if(spec.compatibility)add("- Compatibility: "+spec.compatibility);
 if(spec.agent_specific)add("- Agent-specific note: "+spec.agent_specific);
 if(check?.missing?.length)add("- Verification findings: "+check.missing.join("; "));
 add("");
}
add("### Shared upstream reference resources");
for(const [upstream,resources] of Object.entries(skillManifest.repository_files||{})){
 add("- "+upstream);
 for(const resource of resources)add("  - "+resource);
}
add("");
add("## 5. Specialized probe results");
add("");
add("Probe count: "+probeResults.length+". Execution errors, heuristic findings, partial structural compatibility and pending semantic reading are different statuses.");
for(const item of probeResults){
 add("- "+item.skill+" / "+item.probe+": "+statusLabel(item.status));
 if(item.command)add("  - Command: "+item.command);
 if(item.exit_code!==undefined)add("  - Exit code: "+item.exit_code);
 if(item.compatibility_note)add("  - Compatibility: "+item.compatibility_note);
 if(item.note)add("  - Note: "+item.note);
 add("  - Output summary: "+outputSummary(item));
}
add("");
add("Probe status counts: "+JSON.stringify(probeCounts));
add("");
add("## 6. Build, testing and KGE / Graph Explorer");
add("");
for(const [name,item] of [
 ["Vite app build",build],["Application Playwright E2E",appE2E],
 ["Python webapp-testing / Playwright",pythonStep],["Installed Skill probes",probeStep],
 ["KGE core / adapters / execution / multiproject",kgeTests],
 ["KGE snapshot build",graphBuild],["Graph Explorer build and E2E",explorer]
])add("- "+name+": "+(item?.conclusion||item?.status||"not recorded"));
add("");
add("Inspect the job logs, Playwright reports, screenshots, traces, browser errors and KGE validation evidence for all failures.");
add("");
add("## 7. Candidate verification and artifacts");
add("");
if(candidateReport){
 add("- Candidate verification: "+candidateReport.status);
 add("- Candidate name / ID: "+candidateReport.artifact_name+" / "+candidateReport.artifact_id);
 add("- Candidate ZIP digest: "+candidateReport.artifact_digest);
 add("- Candidate manifest SHA-256: "+candidateReport.manifest_sha256);
 add("- Candidate identity: "+candidateReport.repository+" · "+candidateReport.commit_sha+" · run "+candidateReport.audit_run_id+" · attempt "+candidateReport.audit_run_attempt);
}else add("- Candidate verification report: not generated.");
add("- Candidate manifest SHA-256: "+(candidateManifest.MANIFEST_SHA256||"not generated"));
add("- Candidate manifest file count: "+(candidateManifest.MANIFEST_FILES||"not generated"));
if(gateSimulation){
 add("- Gate simulation: "+gateSimulation.status+"; negative cases: "+(gateSimulation.negative_case_count??"not recorded"));
 add("- Issue #1 modified: "+(gateSimulation.issue_1_modified===true?"YES":"NO"));
 add("- Deployment triggered: "+(gateSimulation.deployment_triggered===true?"YES":"NO"));
}else add("- Gate simulation: not run.");
add("");
add("### GitHub artifact inventory");
if(artifactList.length)for(const item of artifactList)add("- "+item.name+" · ID "+item.id+" · "+item.bytes+" bytes · "+(item.digest||"digest unavailable")+" · expired="+item.expired);
else add("- No artifact metadata returned.");
add("");
add("### Raw evidence file inventory");
add("Files listed: "+evidenceFiles.count+"; omitted by file-count cap: "+evidenceFiles.omitted);
for(const item of evidenceFiles.files)add("- "+item.path+(item.bytes!==undefined?" · "+item.bytes+" bytes":"")+(item.sha256?" · SHA-256 "+item.sha256:"")+(item.type?" · "+item.type:""));
add("");
add("## 8. GPT-6 review obligations");
add("");
add("- Read each original SKILL.md and every required resource listed above; presence does not mean interpretation.");
add("- Interpret instruction-only and instruction/reference Skills manually; Actions do not invoke GPT-6.");
add("- Inspect every executable probe output and distinguish execution from findings.");
add("- Inspect failed/skipped tests, job logs, Playwright reports, screenshots, traces and KGE validation.");
add("- Retrieve code from the exact SHA above, not moving current main.");
add("- Verify exact run, attempt, artifact IDs, digests and manifest SHA.");
add("- Confirm final workflow conclusion after the finalizer job completes.");
add("- Separate blockers from heuristics and low-confidence findings.");
add("");
add("## 9. Approval and publication boundary");
add("");
add("The reviewer field in a later owner comment is a declaration, not a cryptographic GPT-6 signature. GitHub authenticates the account posting the comment.");
add("deploy.yml remains a fail-closed disabled interlock. This audit did not write Issue #1, change Pages configuration, modify Supabase, or change public UI source.");
add("The last external settings checks reported main.protected=false and no repository rulesets; classic branch protection returned 403; Pages and Environment were not verified.");
add("");
add("## 10. Retrieval");
add("");
add("- Audit run: "+runUrl);
add("- Evidence artifact: "+evidenceName+(evidenceArtifact?" · ID "+evidenceArtifact.id+" · "+evidenceArtifact.digest:" · unavailable"));
add("- Final packet artifact: pps-gpt6-review-packet-"+(runNumber||"unknown"));
add("- GitHub API inventory: "+(apiData.ok?"successful":"partial/unavailable")+(apiData.errors.length?" · "+apiData.errors.join("; "):""));
add("");
add("End of packet.");

fs.mkdirSync(outputRoot,{recursive:true});
fs.writeFileSync(path.join(outputRoot,"GPT6-REVIEW-PACKET.md"),lines.join("\n")+"\n","utf8");
fs.writeFileSync(path.join(outputRoot,"gpt6-review-manifest.json"),JSON.stringify(report,null,2)+"\n","utf8");
console.log((finalized?"Final":"Generation-time diagnostic")+" GPT-6 packet generated for "+sha+"; audit job: "+auditConclusion);
