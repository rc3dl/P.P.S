#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

function fileSha256(file){return createHash("sha256").update(fs.readFileSync(file)).digest("hex");}
function readJson(file,fallback=null){try{return JSON.parse(fs.readFileSync(file,"utf8"));}catch{return fallback;}}
function writeJson(file,value){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file,JSON.stringify(value,null,2)+"\n","utf8");
}
function md(value){return String(value??"").replace(/\|/g,"\\|").replace(/\r?\n/g," ");}
function safeList(value){return Array.isArray(value)?value:[];}

export function refreshReviewPacketManifest(outputRoot){
 const root=path.resolve(outputRoot);
 const manifestPath=path.join(root,"gpt6-review-manifest.json");
 const packetPath=path.join(root,"GPT6-REVIEW-PACKET.md");
 const manifest=readJson(manifestPath);
 if(!manifest||manifest.schema!==2)throw new Error("A schema-2 GPT-6 review manifest is required before refreshing its inventory.");
 if(!fs.existsSync(packetPath)||!fs.statSync(packetPath).isFile())throw new Error("GPT-6 review packet is missing.");
 const inventory=[];
 function walk(directory,relative=""){
  for(const entry of fs.readdirSync(directory,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
   const absolute=path.join(directory,entry.name);
   const name=relative?relative+"/"+entry.name:entry.name;
   const info=fs.lstatSync(absolute);
   if(info.isSymbolicLink())throw new Error("Symlink in final review packet: "+name);
   if(info.isDirectory())walk(absolute,name);
   else if(info.isFile()){
    if(name!=="gpt6-review-manifest.json"){
     inventory.push({path:name,bytes:info.size,sha256:fileSha256(absolute)});
    }
   }else{
    throw new Error("Non-regular file in final review packet: "+name);
   }
  }
 }
 walk(root);
 manifest.packet_sha256=fileSha256(packetPath);
 manifest.files=inventory;
 writeJson(manifestPath,manifest);
 return manifest;
}

function markdown(index,summary,identity,runUrl,collectionError,skillsContext,flowD){
 const lines=[];
 const add=value=>lines.push(value);
 add("# P.P.S — GPT-6 Modular Engineering Audit");
 add("");
 add("## 1. Identity and audit classification");
 add("");
 add("- Repository: "+identity.repository);
 add("- Commit SHA: "+identity.commit_sha);
 add("- Workflow run: ["+identity.run_id+"]("+runUrl+")");
 add("- Run number: "+identity.run_number);
 add("- Latest workflow attempt: "+identity.latest_run_attempt);
 add("- Event/ref: "+identity.event+" · "+identity.ref);
 add("- Suite: "+identity.suite);
 add("- Diagnostic only: **"+String(identity.diagnostic_only)+"**");
 add("- Complete required suite: **"+String(index.complete_audit===true)+"**");
 add("- Candidate eligible: **"+String(index.candidate_eligible===true)+"**");
 add("");
 add("A workflow run and SHA are the common identity. Each selected unit records its own producer attempt. Mixing producer attempts is valid only inside this exact run and SHA; no evidence from another run or SHA is eligible.");
 add("");
 add("## 2. Final audit state");
 add("");
 add("| Unit | Latest producer attempt | Job ID | Result | Evidence |");
 add("|---|---:|---:|---|---|");
 for(const [name,job] of Object.entries(index.jobs||{})){
  add("| "+md(name)+" | "+md(job.run_attempt??"—")+" | "+md(job.job_id??"—")+" | "+md(job.conclusion||"missing")+" | "+md(job.evidence_validation?.status||"not available")+" |");
 }
 add("");
 add("## 3. Per-job execution and internal steps");
 add("");
 for(const [name,job] of Object.entries(index.jobs||{})){
  add("### "+name);
  add("");
  add("- Job ID: "+md(job.job_id??"not found"));
  add("- Producer attempt: "+md(job.run_attempt??"not found"));
  add("- Status/conclusion: "+md(job.status||"missing")+" / "+md(job.conclusion||"missing"));
  add("- Started/completed: "+md(job.started_at||"not recorded")+" / "+md(job.completed_at||"not recorded"));
  add("- URL: "+(job.html_url?"["+job.html_url+"]("+job.html_url+")":"not available"));
  if(job.steps?.length){
   add("");
   add("| # | Step | Status | Conclusion |");
   add("|---:|---|---|---|");
   for(const step of job.steps)add("| "+md(step.number)+" | "+md(step.name)+" | "+md(step.status)+" | "+md(step.conclusion)+" |");
  }else{
   add("");
   add("No step records were returned for this job (missing, not run, or unavailable). This is not a passing result.");
  }
  if(job.evidence_artifact){
   add("");
   add("Evidence artifact: "+job.evidence_artifact.name+" · ID "+job.evidence_artifact.id+" · "+(job.evidence_artifact.digest||"digest missing"));
  }
  add("- Evidence verification: **"+md(job.evidence_validation?.status||"missing")+"**");
  for(const error of safeList(job.evidence_validation?.errors))add("  - BLOCKER: "+md(error));
  if(job.role_artifact){
   add("- Role artifact: "+md(job.role_artifact.name)+" · ID "+md(job.role_artifact.id)+" · "+md(job.role_artifact.digest));
   add("- Role verification: **"+md(job.role_artifact_validation?.status||"missing")+"**");
   for(const error of safeList(job.role_artifact_validation?.errors))add("  - BLOCKER: "+md(error));
  }
  if(job.provenance)add("- Evidence producer: "+md(job.provenance.job_name)+" · job "+md(job.provenance.job_id)+" · attempt "+md(job.provenance.run_attempt)+" · generated "+md(job.provenance.generated_at));
  if(job.role_provenance)add("- Role producer: "+md(job.role_provenance.job_name)+" · job "+md(job.role_provenance.job_id)+" · attempt "+md(job.role_provenance.run_attempt)+" · generated "+md(job.role_provenance.generated_at));
  add("");
 }
 add("## 4. Rerun and producer-attempt history");
 add("");
 for(const [name,attempts] of Object.entries(index.attempt_history||{})){
  add("### "+name);
  if(!attempts?.length){add("- No job record found in any attempt.");add("");continue;}
  add("| Attempt | Job ID | Status | Conclusion |");
  add("|---:|---:|---|---|");
  for(const item of attempts)add("| "+md(item.run_attempt)+" | "+md(item.job_id)+" | "+md(item.status)+" | "+md(item.conclusion)+" |");
  const selected=index.jobs?.[name];
  if(selected)add("- Selected: attempt "+md(selected.run_attempt)+", job ID "+md(selected.job_id)+", conclusion "+md(selected.conclusion)+".");
  add("");
 }
 add("A newer failure, cancellation or skipped result supersedes every earlier result for that logical job. A job not rerun can retain a successful prior attempt, provided its artifact provenance and common repository/SHA/run identity verify.");
 add("");
 add("## 5. Artifact registry and integrity");
 add("");
 add("| Artifact | ID | SHA-256 digest | Expired |");
 add("|---|---:|---|---|");
 for(const artifact of safeList(index.artifacts))add("| "+md(artifact.name)+" | "+md(artifact.id)+" | "+md(artifact.digest||"missing")+" | "+md(artifact.expired)+" |");
 add("");
 add("Artifact file inventories are recomputed after downloading each job archive. ZIP traversal, duplicate entries, symlinks, encrypted members, extra files, missing files, altered hashes, wrong run/SHA, wrong producer job, wrong attempt, expired artifacts and ambiguous IDs are blockers.");
 add("");
 add("## 6. Candidate and source build");
 add("");
 const candidate=index.candidate||{};
 add("- Candidate status: **"+md(candidate.status||"missing")+"**");
 if(candidate.artifact)add("- Candidate artifact: "+md(candidate.artifact.name)+" · ID "+md(candidate.artifact.id)+" · "+md(candidate.artifact.digest));
 add("- Candidate producer job/attempt: "+md(candidate.job_id??"not recorded")+" / "+md(candidate.run_attempt??"not recorded"));
 add("- Candidate producer conclusion: "+md(candidate.producer_job_conclusion||"not recorded"));
 if(candidate.note)add("- Candidate note: "+md(candidate.note));
 add("- Manifest SHA-256: "+md(candidate.manifest_sha256||"not available"));
 if(candidate.source_app_build)add("- Source app build: job "+md(candidate.source_app_build.job_id)+", attempt "+md(candidate.source_app_build.run_attempt)+", artifact "+md(candidate.source_app_build.artifact_name)+", digest "+md(candidate.source_app_build.artifact_digest)+".");
 for(const error of safeList(candidate.errors))add("- BLOCKER: "+md(error));
 add("");
 add("The candidate must be made from the exact immutable dist artifact produced by the selected successful app-build job. App Quality E2E and Skills Probes independently download and verify that same producer artifact in parallel. Candidate Validation never rebuilds the application; its schema-2 manifest binds both the candidate producer and app-build source producer.");
 add("");
 add("## 7. Gate and publication boundary");
 add("");
 add("- Candidate eligible: **"+String(index.candidate_eligible===true)+"**");
 add("- Full approval-gate simulation: **"+md(index.gate_simulation?.status||"not-run")+"**");
 if(index.gate_simulation?.reason)add("- Gate simulation reason: "+md(index.gate_simulation.reason));
 if(index.gate_simulation?.negative_case_count!==undefined)add("- Rejected adversarial cases: "+md(index.gate_simulation.negative_case_count));
 if(index.gate_simulation?.errors)add("- Gate simulation blocker: "+md(index.gate_simulation.errors));
 add("- GPT-6 approval is still a separate owner-reviewed operation; this packet does not publish or create an approval.");
 add("- Issue #1 was not written by the audit finalizer.");
 add("- deploy.yml is a manual-only, candidate-gated workflow: read-only preflight, serialized production concurrency, a separate github-pages Environment review, a second preflight after approval, and Pages write permissions confined to the publish job.");
 add("- This audit does not approve the production Environment, trigger deploy-pages, create a deployment record, or publish the candidate.");
 add("- The preflight independently requires GitHub Pages source build_type=workflow, the canonical project URL, a required reviewer, disabled administrator bypass, and an allowlist containing only main. These repository settings are checked at deployment time; this audit does not assert that they are already configured.");
 add("- GitHub Pages settings and production Environment configuration remain external prerequisites; this audit does not alter them.");
 add("- GitHub Pages settings, production deployment, environments, Supabase and app logic are outside this workflow change.");
 add("");
 add("## 8. GPT-6 agent Skills context");
 add("");
 add("- Skills context status: **"+md(skillsContext?.status||"missing")+"**");
 add("- Verified Skills: **"+md(skillsContext?.verified_skill_count??0)+"/"+md(skillsContext?.expected_skill_count??0)+"**");
 if(skillsContext?.status==="verified"){
  add("- Original pinned Skill files are included at `skills-context/bundle/skills/<skill-id>/`.");
  add("- Agent entrypoint: `skills-context/GPT6-SKILLS-CONTEXT.md`; machine-readable source/hash index: `skills-context/context.json`.");
  add("- Producer: "+md(skillsContext.producer_job_name)+" · job "+md(skillsContext.producer_job_id)+" · artifact "+md(skillsContext.artifact_name)+".");
  add("- GPT-6 must read and apply the original Skill instructions and required references in its own work session; installation and CI probes are not semantic review.");
 }else{
  add("- BLOCKER: original Skills context is not verified and is unavailable for semantic GPT-6 review.");
  for(const error of safeList(skillsContext?.errors))add("  - "+md(error));
 }
 add("");
 add("The attached Skills are original, pinned upstream files. Use them as model procedures or executable toolkits according to their declared mode; do not treat CI installation as proof that GPT-6 has applied them.");
 add("");
 add("## 9. Flow D — visual, interaction and motion review");
 add("");
 add("- Execution report: `" + md(flowD.relative_path) + "`");
 add("- Evidence file SHA-256: `" + md(flowD.file_sha256 || "missing") + "`");
 add("- Flow D status: **" + md(flowD.status) + "**");
 add("- Commit binding: **" + (flowD.identity_matches ? "verified" : "BLOCKED") + "**");
 if(flowD.report){
  add("- Tested source commit: `" + md(flowD.report.commit_sha || "missing") + "`");
  add("- Tested production build tree SHA-256: `" + md(flowD.report.tested_dist?.tree_sha256 || "missing") + "`");
  add("- Fresh viewport screenshots: **" + md(safeList(flowD.report.screenshots).length) + "**");
  add("- Twelve-stage contract: **" + md(safeList(flowD.report.stages).length) + "/12**");
  add("");
  add("| Stage | Skill | CI evidence status | Evidence |");
  add("|---|---|---|---|");
  for(const stage of safeList(flowD.report.stages)){
   add("| " + md(stage.step_id) + " | " + md(stage.skill_id) + " | " + md(stage.status) + " | " + md(safeList(stage.evidence).join(", ") || "none") + " |");
  }
  if(flowD.report.complete!==true){
   add("");
   add("**Semantic approval is still pending.** A passing deterministic probe is not proof that an instruction-only Skill performed its review.");
  }
  for(const limitation of safeList(flowD.report.limitations))add("- Limitation: " + md(limitation));
  for(const error of safeList(flowD.errors))add("- **BLOCKER:** " + md(error));
 }else{
  add("- **BLOCKER:** Flow D execution evidence is missing or could not be parsed.");
  for(const error of safeList(flowD.errors))add("- " + md(error));
 }
 add("");
 add("The GPT-6 reviewer must inspect every fresh screenshot and every source-bound finding; preserve original Design Taste output; distinguish executable probes from instruction-only Skills; and record explicit approval, rejection, or pending status for Impeccable, Web Design Guidelines, Improve Animations, Find Animation Opportunities, Interrupt UI, Review Animations and Emil Design Engineering. Never convert `agent-review-required` into a pass.");
 add("");
 add("## 10. GPT-6 review checklist");
 add("");
 add("- [ ] Inspect source at the exact SHA above, not moving main.");
 const skillCount = JSON.parse(fs.readFileSync(".github/skills/manifest.json", "utf8")).skills.length;
 add("- [ ] Read all "+skillCount+" pinned original Skills and every required resource; installation alone is not semantic review.");
 add("- [ ] For every Skill, record the exact repository/ref/source path, all required files read and their SHA-256 hashes, a substantive summary and itemized findings/resolutions.");
 add("- [ ] For every audit area, record inspected repository files and SHA-256 hashes, linked passing verification runs, findings and remediation status.");
 add("- [ ] Ensure the review record binds the exact audited commit and report run; status-only or legacy approval payloads are invalid.");
 add("- [ ] Distinguish instruction-only Skills from executable probes.");
 add("- [ ] Inspect app-quality E2E, Playwright reports, screenshots and traces.");
 add("- [ ] Inspect the full KGE snapshot, validation, warnings, digest, provenance and multiproject tests.");
 add("- [ ] Inspect Graph Explorer, keyboard/accessibility, empty states, execution plan and server safety tests.");
 add("- [ ] Inspect security contract results and the live read-only negative Deploy-gate check.");
 add("- [ ] Confirm the candidate ZIP and schema-2 manifest are tied to the exact app-build artifact and candidate-validation producer.");
 add("- [ ] Review failures, skipped jobs, cancellations, missing jobs and any unavailable/expired evidence explicitly.");
 add("");
 add("## 11. Collection errors and limits");
 add("");
 if(collectionError)add("- Evidence API collection did not complete: "+md(collectionError));
 else add("- Evidence API collection completed; each job/artifact status is recorded above.");
 for(const error of safeList(index.collection_errors))add("- Collection error: "+md(error));
 for(const error of safeList(index.limitations))add("- "+md(error));
 add("");
 add("## 12. Summary");
 add("");
 add("Machine-readable summary follows:");
 add("");
 add(JSON.stringify(summary,null,2));
 add("");
 add("End of modular GPT-6 review packet.");
 return lines.join("\n")+"\n";
}

export function resolveReviewEvidenceRoot(requestedEvidenceRoot,outputRoot){
 return path.resolve(requestedEvidenceRoot||path.join(outputRoot,"evidence"));
}

export function preserveCanonicalCandidateEvidence(evidenceRoot,outputRoot,candidateEligible=false){
 const requiredFiles=["candidate-verification.json","pages-artifact-manifest.txt"];
 const sourceDirectory=path.join(path.resolve(evidenceRoot),"artifacts","skills-audit");
 const targetDirectory=path.join(path.resolve(outputRoot),"evidence","artifacts","skills-audit");
 const present=requiredFiles.filter(name=>fs.existsSync(path.join(sourceDirectory,name))&&fs.statSync(path.join(sourceDirectory,name)).isFile());
 const missing=requiredFiles.filter(name=>!present.includes(name));
 if(candidateEligible&&missing.length){
  throw new Error("Eligible candidate is missing canonical review evidence: "+missing.join(", "));
 }
 if(missing.length){
  return {status:present.length?"incomplete":"missing",files:[],missing};
 }
 fs.mkdirSync(targetDirectory,{recursive:true});
 for(const name of requiredFiles)fs.copyFileSync(path.join(sourceDirectory,name),path.join(targetDirectory,name));
 return {
  status:"copied",
  files:requiredFiles.map(name=>({
   path:path.posix.join("evidence","artifacts","skills-audit",name),
   bytes:fs.statSync(path.join(targetDirectory,name)).size,
   sha256:fileSha256(path.join(targetDirectory,name))
  })),
  missing:[]
 };
}

export function loadFlowDExecution(evidenceRoot, identity){
 const relativePath=path.join("units","skills-probes","artifacts","job-evidence","flow-d","flow-d-execution.json");
 const absolutePath=path.join(path.resolve(evidenceRoot),relativePath);
 if(!fs.existsSync(absolutePath)){
  return {relative_path:relativePath,status:"missing",identity_matches:false,complete:false,file_sha256:null,report:null,errors:["No Flow D execution report was found in the verified skills-probes job evidence."]};
 }
 let report;
 try{report=JSON.parse(fs.readFileSync(absolutePath,"utf8"));}
 catch(error){
  return {relative_path:relativePath,status:"invalid",identity_matches:false,complete:false,file_sha256:fileSha256(absolutePath),report:null,errors:["Flow D report is not valid JSON: "+error.message]};
 }
 const errors=[];
 if(report?.schema!==1)errors.push("Flow D report schema 1 is required.");
 if(report?.workflow_id!=="D")errors.push("Flow D report workflow identity must be D.");
 if(report?.repository!==identity?.repository)errors.push("Flow D report repository does not match the audited repository.");
 if(report?.commit_sha!==identity?.commit_sha)errors.push("Flow D report commit does not match the exact audited SHA.");
 const expected=[
  "D.impeccable","D.design-taste-frontend","D.web-design-guidelines","D.break-ui",
  "D.fix-layout-shift","D.mobile-native","D.improve-animations","D.find-animation-opportunities",
  "D.animation-performance","D.interrupt-ui","D.review-animations","D.emil-design-eng",
 ];
 const actual=safeList(report?.stages).map(stage=>stage.step_id);
 if(JSON.stringify(actual)!==JSON.stringify(expected))errors.push("Flow D report does not contain the approved twelve stages in order.");
 if(!/^[a-f0-9]{64}$/i.test(String(report?.tested_dist?.tree_sha256||"")))errors.push("Flow D report is not bound to a production dist tree SHA-256.");
 if(safeList(report?.screenshots).length!==3)errors.push("Flow D must include fresh desktop, tablet and mobile screenshots.");
 for(const capture of safeList(report?.screenshots)){
  if(!/^[a-f0-9]{64}$/i.test(String(capture?.sha256||"")))errors.push("A Flow D screenshot is missing a valid SHA-256: "+String(capture?.viewport||"unknown"));
 }
 const identityMatches=errors.length===0;
 return {
  relative_path:relativePath,
  file_sha256:fileSha256(absolutePath),
  status:identityMatches?(report.status||"unknown"):"invalid",
  identity_matches:identityMatches,
  complete:report.complete===true,
  errors,
  report,
 };
}

export async function generateModularReviewPacket({evidenceRoot:requestedEvidenceRoot,outputRoot,repository,sha,runId,runNumber,attempt,event,ref,runUrl}){
 const collector=path.resolve(".github/scripts/collect-modular-evidence.py");
 const evidenceRoot=resolveReviewEvidenceRoot(requestedEvidenceRoot,outputRoot);
 fs.mkdirSync(outputRoot,{recursive:true});
 const suite=process.env.PPS_SUITE||"full";
 const result=spawnSync(process.env.PYTHON||"python",[
  collector,"--out",evidenceRoot
 ],{
  encoding:"utf8",stdio:["ignore","pipe","pipe"],
  env:{...process.env,GITHUB_TOKEN:process.env.GITHUB_TOKEN||"",PPS_SUITE:suite}
 });
 let collectionError=null;
 if(result.status!==0){
  collectionError=(result.stderr||result.stdout||"Evidence collector exited without a result").trim();
  if(!fs.existsSync(path.join(evidenceRoot,"audit-evidence-index.json"))){
   const missingJobs={};
   for(const name of ["security-static","database-contracts","skills-integrity","app-build","app-quality","skills-probes","kge-core","graph-explorer","candidate-validation"]){
    missingJobs[name]={job_name:name,job_id:null,run_attempt:null,status:"unavailable",conclusion:"missing",steps:[],
      evidence_artifact:null,evidence_validation:{status:"missing",errors:["collector could not retrieve GitHub job-attempt records"]}};
   }
   const index={
    schema:2,identity:{repository,commit_sha:sha,run_id:runId,run_number:runNumber,
     latest_run_attempt:attempt,event,ref,suite,diagnostic_only:suite!=="full"},
    jobs:missingJobs,candidate:{status:"unavailable",errors:[collectionError]},
    complete_audit:false,candidate_eligible:false,artifacts:[],attempt_history:{},
    limitations:["Finalizer could not retrieve complete workflow-attempt or artifact metadata; no unit is assumed successful."]
   };
   const indexPath=path.join(evidenceRoot,"audit-evidence-index.json");
   writeJson(indexPath,index);
   writeJson(path.join(evidenceRoot,"collection-summary.json"),{
    complete_audit:false,candidate_eligible:false,diagnostic_only:suite!=="full",failed_jobs:Object.keys(missingJobs),invalid_evidence:Object.keys(missingJobs)
   });
   writeJson(path.join(evidenceRoot,"artifacts/skills-audit/audit-evidence-index.json"),index);
  }
 }
 const indexPath=path.join(evidenceRoot,"audit-evidence-index.json");
 const summaryPath=path.join(evidenceRoot,"collection-summary.json");
 const index=readJson(indexPath,{schema:0,complete_audit:false,candidate_eligible:false,jobs:{},artifacts:[]});
 const summary=readJson(summaryPath,{complete_audit:false,candidate_eligible:false,failed_jobs:[],invalid_evidence:[]});
 const skillsContext=readJson(path.join(outputRoot,"skills-context","context.json"),{schema:1,status:"missing",expected_skill_count:0,verified_skill_count:0,skills:[],errors:["GPT-6 Skills context was not attached to this review packet."]});
 const flowD=loadFlowDExecution(evidenceRoot,index.identity||{repository,commit_sha:sha});

 // Run the full positive/negative approval-gate simulation only after every
 // required job and the real candidate have independently verified.
 // A simulation failure is recorded as a blocker, not allowed to erase the packet.
 const gateSimulationPath=path.join(evidenceRoot,"artifacts","skills-audit","modular-gate-simulation.json");
 let gateSimulation={status:"not-run",reason:null};
 if(index.identity?.suite==="full" && index.candidate_eligible===true){
  fs.mkdirSync(path.dirname(gateSimulationPath),{recursive:true});
  const simulation=spawnSync(process.env.PYTHON||"python",[
   path.resolve(".github/scripts/simulate_real_candidate_gate.py"),
   "--modular-full","--evidence-root",evidenceRoot,"--out",gateSimulationPath
  ],{
   encoding:"utf8",stdio:["ignore","pipe","pipe"],
   env:{...process.env,GITHUB_TOKEN:process.env.GITHUB_TOKEN||""}
  });
  if(simulation.status===0){
   gateSimulation=readJson(gateSimulationPath,{status:"invalid-result"});
   gateSimulation.status=gateSimulation.status==="passed"?"passed":"invalid-result";
  }else{
   gateSimulation={
    status:"failed",
    exit_code:simulation.status,
    errors:(simulation.stderr||simulation.stdout||"modular gate simulation did not return a result").trim()
   };
   index.candidate_eligible=false;
   summary.candidate_eligible=false;
   summary.invalid_evidence=[...safeList(summary.invalid_evidence),"modular-gate-simulation"];
   writeJson(gateSimulationPath,gateSimulation);
  }
 }else{
  gateSimulation.reason=index.identity?.diagnostic_only===true
   ?"diagnostic-only suite cannot execute candidate approval simulation"
   :"no fully verified eligible candidate exists";
 }
 index.gate_simulation=gateSimulation;
 summary.gate_simulation={status:gateSimulation.status,negative_case_count:gateSimulation.negative_case_count??null};
 summary.candidate_eligible=index.candidate_eligible===true;
 writeJson(indexPath,index);
 writeJson(path.join(evidenceRoot,"artifacts","skills-audit","audit-evidence-index.json"),index);
 writeJson(summaryPath,summary);

 // Preserve the exact canonical candidate proof inside the review ZIP.
 // deploy.yml validates these files against this run, candidate artifact and manifest.
 const candidateEvidence=preserveCanonicalCandidateEvidence(
  evidenceRoot,outputRoot,index.candidate_eligible===true
 );

 const packetPath=path.join(outputRoot,"GPT6-REVIEW-PACKET.md");
 const identity=index.identity||{
  repository,commit_sha:sha,run_id:runId,run_number:runNumber,latest_run_attempt:attempt,
  event,ref,suite,diagnostic_only:suite!=="full"
 };
 fs.writeFileSync(packetPath,markdown(index,summary,identity,runUrl,collectionError,skillsContext,flowD),"utf8");
 const inventory=[];
 function walk(dir,relative=""){
  if(!fs.existsSync(dir))return;
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   const full=path.join(dir,entry.name),rel=relative?relative+"/"+entry.name:entry.name;
   const st=fs.lstatSync(full);
   if(st.isSymbolicLink())throw new Error("Symlink in final review packet: "+rel);
   if(st.isDirectory())walk(full,rel);
   else if(st.isFile()&&rel!=="gpt6-review-manifest.json")inventory.push({path:rel,bytes:st.size,sha256:fileSha256(full)});
   else throw new Error("Non-regular file in final review packet: "+rel);
  }
 }
 walk(outputRoot);
 const manifest={
  schema:2,repository,commit_sha:sha,run_id:runId,run_number:runNumber,run_attempt:attempt,
  generated_at:new Date().toISOString(),suite,diagnostic_only:suite!=="full",
  complete_audit:index.complete_audit===true,candidate_eligible:index.candidate_eligible===true,
  audit_evidence_index_sha256:fs.existsSync(indexPath)?fileSha256(indexPath):null,
  packet_sha256:fileSha256(packetPath),files:inventory,
  collection_status:collectionError?"partial":"complete",collection_error:collectionError,
  skills_context_status:skillsContext.status,
  skills_context_verified_count:skillsContext.verified_skill_count??0,
  skills_context_expected_count:skillsContext.expected_skill_count??0,
  flow_d_status:flowD.status,
  flow_d_identity_matches:flowD.identity_matches,
  flow_d_complete:flowD.complete,
  flow_d_evidence_sha256:flowD.file_sha256,
  flow_d_pending_stages:safeList(flowD.report?.stages).filter(stage=>stage.status==="agent-review-required"||stage.status==="ci-probed-agent-critique-required"||String(stage.status||"").includes("awaiting")).map(stage=>stage.step_id),
  candidate_evidence_status:candidateEvidence.status,
  candidate_evidence_files:candidateEvidence.files,
  producer_attempts:Object.fromEntries(Object.entries(index.jobs||{}).map(([name,job])=>[name,{
   job_id:job.job_id??null,run_attempt:job.run_attempt??null,conclusion:job.conclusion??"missing"
  }]))
 };
 writeJson(path.join(outputRoot,"gpt6-review-manifest.json"),manifest);
 if(collectionError)console.error("GPT6_MODULAR_COLLECTION_PARTIAL "+collectionError);
 console.log("GPT6_MODULAR_PACKET "+packetPath);
 console.log("GPT6_MODULAR_EVIDENCE "+evidenceRoot);
 console.log("CANDIDATE_ELIGIBLE "+String(manifest.candidate_eligible));
 return manifest;
}
