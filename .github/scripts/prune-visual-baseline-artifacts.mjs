#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const API_VERSION="2022-11-28";
const WORKFLOW_FILE=".github/workflows/skills-audit.yml";
// Keep source reports and review packets as immutable historical evidence.
// Only the replaceable latest-only screenshot memory is eligible for retention cleanup.
function assert(condition,message){if(!condition)throw new Error(message);}
function digest(bytes){return crypto.createHash("sha256").update(bytes).digest("hex");}
export function shouldPruneVisualArtifact(name){
 return name==="pps-visual-baseline-memory";
}
export function canPruneHistory({currentBranch,artifactBranch,verifiedMemory,verifiedReview}){
 return Boolean(currentBranch&&artifactBranch===currentBranch&&verifiedMemory===true&&verifiedReview===true);
}
export function findCurrentReviewPacket(artifacts,{runId,runNumber}){
 const prefix="pps-gpt6-review-packet-"+runNumber;
 return artifacts.find(item=>
  (item.name===prefix||item.name.startsWith(prefix+"-attempt-"))&&
  item.expired!==true&&item.workflow_run?.id===runId
 )||null;
}
export async function waitForCurrentReviewPacket({listArtifacts,runId,runNumber,attempts=8,delayMs=1500,sleep=(ms)=>new Promise(resolve=>setTimeout(resolve,ms))}){
 for(let attempt=1;attempt<=attempts;attempt++){
  const packet=findCurrentReviewPacket(await listArtifacts(),{runId,runNumber});
  if(packet)return packet;
  if(attempt<attempts)await sleep(delayMs);
 }
 return null;
}
async function request(url,token,method="GET"){
 return fetch(url,{method,headers:{
  Accept:"application/vnd.github+json",Authorization:"Bearer "+token,
  "X-GitHub-Api-Version":API_VERSION,"User-Agent":"pps-visual-baseline-retention"
 },signal:AbortSignal.timeout(120000)});
}
async function apiList(url,key,token){
 const result=[];
 for(let page=1;page<=100;page++){
  const join=url.includes("?")?"&":"?";
  const response=await request(url+join+"per_page=100&page="+page,token);
  assert(response.ok,"GitHub API "+response.status+" while listing "+key);
  const body=await response.json();
  assert(Array.isArray(body[key]),"GitHub API response is missing "+key+".");
  result.push(...body[key]);
  if(body[key].length<100)return result;
 }
 throw new Error("GitHub pagination limit exceeded for "+key+".");
}
async function readCurrentMemory({repo,runId,runNumber,branch,artifacts,token,api}){
 const matches=artifacts.filter(item=>item.name==="pps-visual-baseline-memory"&&item.expired!==true&&item.workflow_run?.id===runId);
 assert(matches.length===1,"Expected exactly one unexpired current-run visual-memory artifact.");
 const artifact=matches[0];
 const response=await request(api+"/repos/"+repo+"/actions/artifacts/"+artifact.id+"/zip",token);
 assert(response.ok,"Cannot download current visual memory artifact.");
 const archive=Buffer.from(await response.arrayBuffer());
 assert("sha256:"+digest(archive)===artifact.digest,"Current visual-memory ZIP digest mismatch.");
 const temp=path.join(process.env.RUNNER_TEMP||"/tmp","pps-visual-memory-"+runId+".zip");
 fs.writeFileSync(temp,archive);
 try{
  const test=await request(api+"/repos/"+repo+"/actions/artifacts/"+artifact.id,token);
  assert(test.ok,"Current visual-memory artifact disappeared during verification.");
  const {execFileSync}=await import("node:child_process");
  execFileSync("unzip",["-t",temp],{stdio:"ignore"});
  const members=execFileSync("unzip",["-Z1",temp],{encoding:"utf8",maxBuffer:32*1024*1024}).trim().split(/\r?\n/).filter(Boolean);
  assert(members.includes("visual-baseline-index.json")&&members.includes("baseline-artifact-provenance.json"),"Current visual memory is missing its manifests.");
  const indexBytes=execFileSync("unzip",["-p",temp,"visual-baseline-index.json"],{encoding:"buffer",maxBuffer:64*1024*1024});
  const provenanceBytes=execFileSync("unzip",["-p",temp,"baseline-artifact-provenance.json"],{encoding:"buffer",maxBuffer:2*1024*1024});
  const index=JSON.parse(indexBytes.toString("utf8"));
  const provenance=JSON.parse(provenanceBytes.toString("utf8"));
  assert(digest(indexBytes)===provenance.index_sha256,"Current visual-memory index digest mismatch.");
  assert(provenance.repository===repo&&Number(provenance.run_id)===runId&&Number(provenance.run_number)===runNumber,"Current visual-memory provenance does not match this run.");
  assert(provenance.ref==="refs/heads/"+branch&&provenance.branch===branch,"Current visual-memory provenance branch mismatch.");
  assert(index.baseline_policy?.mode==="latest-clean-baseline-per-scenario","Latest-only baseline policy is absent.");
  for(const entry of index.entries||[])for(const screenshot of entry.evidence?.screenshots||[]){
   assert(screenshot.memory_path&&members.includes(screenshot.memory_path),"A retained screenshot is missing from the current archive.");
  }
  return {artifact,index,provenance};
 }finally{fs.rmSync(temp,{force:true});}
}
async function main(){
 const provenancePath=path.resolve(readArg("--provenance","artifacts/final-review/visual-baseline-memory/baseline-artifact-provenance.json"));
 const localProvenance=JSON.parse(fs.readFileSync(provenancePath,"utf8"));
 const repo=process.env.GITHUB_REPOSITORY,token=process.env.GITHUB_TOKEN;
 const runId=Number(process.env.GITHUB_RUN_ID),runNumber=Number(process.env.GITHUB_RUN_NUMBER);
 const ref=process.env.GITHUB_REF||"";
 const branch=ref.startsWith("refs/heads/")?ref.slice("refs/heads/".length):null;
 assert(repo&&token&&runId>0&&runNumber>0&&branch,"Current workflow context is incomplete.");
 const api=(process.env.GITHUB_API_URL||"https://api.github.com").replace(/\/+$/,"");
 const currentArtifacts=await apiList(api+"/repos/"+repo+"/actions/runs/"+runId+"/artifacts","artifacts",token);
 const currentMemory=await readCurrentMemory({repo,runId,runNumber,branch,artifacts:currentArtifacts,token,api});
 assert(currentMemory.provenance.index_sha256===localProvenance.index_sha256,"Uploaded memory differs from the finalizer's local provenance.");
 const currentPacket=await waitForCurrentReviewPacket({
  listArtifacts:()=>apiList(api+"/repos/"+repo+"/actions/runs/"+runId+"/artifacts","artifacts",token),
  runId,runNumber,attempts:8,delayMs:1500
 });
 assert(currentPacket,"Current GPT-6 review packet is not uploaded after bounded retries; refusing cleanup.");
 const eligible=canPruneHistory({
  currentBranch:branch,
  artifactBranch:currentMemory.provenance.branch?.replace(/^refs\/heads\//,""),
  verifiedMemory:true,verifiedReview:true
 });
 if(!eligible){
  console.log("VISUAL_ARTIFACT_PRUNE_SKIPPED "+JSON.stringify({branch,inheritedBranch:currentMemory.provenance.inherited_from?.branch||null,reason:"current-branch-memory-not-an-in-place-successor"}));
  return;
 }
 const runs=await apiList(api+"/repos/"+repo+"/actions/runs?branch="+encodeURIComponent(branch)+"&status=completed","workflow_runs",token);
 const prior=runs.filter(run=>run.id!==runId&&Number(run.run_number)<runNumber&&run.path===WORKFLOW_FILE&&run.head_branch===branch&&run.head_repository?.full_name===repo&&run.status==="completed");
 let deleted=0,kept=0;
 for(const run of prior){
  const items=await apiList(api+"/repos/"+repo+"/actions/runs/"+run.id+"/artifacts","artifacts",token);
  for(const item of items){
   if(item.expired===true||!shouldPruneVisualArtifact(item.name))continue;
   const response=await request(api+"/repos/"+repo+"/actions/artifacts/"+item.id,token,"DELETE");
   if(response.status===204||response.status===404){deleted++;continue;}
   assert(response.ok,"Failed to delete superseded visual artifact "+item.id+" (HTTP "+response.status+").");
   deleted++;
  }
  kept+=items.filter(item=>!shouldPruneVisualArtifact(item.name)).length;
 }
 console.log("VISUAL_ARTIFACT_PRUNE "+JSON.stringify({
  branch,currentMemoryArtifactId:currentMemory.artifact.id,previousRuns:prior.length,
  deletedVisualArtifacts:deleted,nonVisualArtifactsKept:kept,
  retainedScenarioCount:currentMemory.index.entries.length,
  retainedScreenshotCount:currentMemory.provenance.baseline_screenshot_count
 }));
}
function readArg(name,fallback){const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]||fallback:fallback;}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(new URL(import.meta.url).pathname)){
 main().catch(error=>{console.error("VISUAL_ARTIFACT_PRUNE_BLOCKED "+(error.stack||error));process.exitCode=1;});
}
