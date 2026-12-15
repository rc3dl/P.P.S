#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {execFileSync} from "node:child_process";
import {validateBaselineEntry} from "./visual-baseline-memory.mjs";

const ARTIFACT_NAME="pps-visual-baseline-memory";
const WORKFLOW_FILE=".github/workflows/skills-audit.yml";
const API_VERSION="2022-11-28";
function assert(condition,message){if(!condition)throw new Error(message);}
function digest(bytes){return crypto.createHash("sha256").update(bytes).digest("hex");}
function stable(value){
 if(value===null||typeof value==="string"||typeof value==="boolean")return JSON.stringify(value);
 if(typeof value==="number"){assert(Number.isFinite(value),"Non-finite JSON number.");return JSON.stringify(value);}
 if(Array.isArray(value))return "["+value.map(stable).join(",")+"]";
 assert(value&&typeof value==="object","Unsupported JSON value.");
 return "{"+Object.keys(value).filter(k=>value[k]!==undefined).sort().map(k=>JSON.stringify(k)+":"+stable(value[k])).join(",")+"}";
}
function entryKey(entry){
 return [entry.scenario_id,entry.fingerprint,entry.identity?.run_id,entry.evidence?.app_quality_artifact?.id].join("\0");
}
export function mergeBaselineEntries(previous,current){
 assert(Array.isArray(previous)&&Array.isArray(current),"Baseline entry sets must be arrays.");
 const latest=new Map();
 const keepNewest=entry=>{
  validateBaselineEntry(entry);
  const old=latest.get(entry.scenario_id);
  if(!old||(Date.parse(entry.recorded_at)||0)>=(Date.parse(old.recorded_at)||0))latest.set(entry.scenario_id,entry);
 };
 for(const entry of previous)keepNewest(entry);
 for(const entry of current){
  if(entry.audit_context?.complete_audit!==true)continue;
  keepNewest(entry);
 }
 return [...latest.values()].sort((a,b)=>a.scenario_id.localeCompare(b.scenario_id));
}
export function selectPriorBaselineProducer(jobs){
 const matches=jobs.filter(job=>job.name==="finalize-review");
 assert(matches.length===1,"Expected exactly one prior finalize-review job.");
 const producer=matches[0];
 const id=Number(producer.id);
 if(producer.conclusion!=="success"||!Number.isSafeInteger(id)||id<=0){
  return {eligible:false,reason:"producer-not-successful",producer};
 }
 return {eligible:true,producer};
}

export function validatePreviousBundle({index,provenance,run,artifact,indexBytes}){
 assert(index&&(index.schema===1||index.schema===2)&&Array.isArray(index.entries),"Previous baseline index schema/entries are invalid.");
 assert(provenance&&provenance.schema===1,"Previous baseline artifact provenance schema is invalid.");
 assert(provenance.repository===run.repository,"Previous baseline repository mismatch.");
 assert(provenance.ref===run.ref&&provenance.branch===run.branch,"Previous baseline branch/ref mismatch.");
 assert(Number(provenance.run_id)===Number(run.id)&&Number(provenance.run_number)===Number(run.run_number),"Previous baseline run identity mismatch.");
 assert(Number(provenance.run_attempt)===Number(run.run_attempt),"Previous baseline attempt mismatch.");
 assert(provenance.source_sha256===run.head_sha,"Previous baseline source SHA mismatch.");
 assert(provenance.workflow_file===run.path&&provenance.workflow_ref===run.workflow_ref,"Previous baseline workflow identity mismatch.");
 assert(provenance.workflow_sha===run.head_sha,"Previous baseline workflow SHA mismatch.");
 assert(provenance.producer_job_name==="finalize-review"&&Number(provenance.producer_job_id)>0,"Previous baseline producer is not the finalizer job.");
 assert(provenance.artifact_name===ARTIFACT_NAME,"Previous baseline artifact name mismatch.");
 assert(provenance.index_sha256===digest(indexBytes),"Previous baseline index content SHA-256 mismatch.");
 assert(artifact.name===ARTIFACT_NAME&&Number(artifact.id)>0,"Previous baseline artifact ID/name mismatch.");
 assert(artifact.workflow_run?.id===Number(run.id),"Previous baseline archive belongs to another run.");
 assert(artifact.expired!==true,"Previous baseline archive is expired.");
 const expires=Date.parse(artifact.expires_at||"");
 assert(Number.isFinite(expires)&&expires>Date.now(),"Previous baseline artifact has expired.");
 for(const entry of index.entries)validateBaselineEntry(entry);
 assert(index.identity?.repository===run.repository&&index.identity?.branch===run.ref,"Previous baseline index header identity mismatch.");
 assert(index.identity?.source_sha256===run.head_sha&&Number(index.identity?.run_id)===Number(run.id),"Previous baseline index source mismatch.");
 return true;
}
async function apiJson(url,token){
 const response=await fetch(url,{headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":API_VERSION,"User-Agent":"pps-visual-baseline-memory"},signal:AbortSignal.timeout(45000)});
 if(!response.ok)throw new Error("GitHub API "+response.status+" for "+url);
 return response.json();
}
async function apiList(url,key,token){
 const items=[];
 for(let page=1;page<=100;page++){
  const join=url.includes("?")?"&":"?";
  const body=await apiJson(url+join+"per_page=100&page="+page,token);
  if(!Array.isArray(body[key]))throw new Error("GitHub API page has no "+key+" array.");
  items.push(...body[key]);
  if(body[key].length<100)return items;
 }
 throw new Error("GitHub API pagination exceeded 100 pages for "+key+".");
}
async function currentProducerJob(repo,runId,attempt,token,api){
 const jobs=await apiList(api+"/repos/"+repo+"/actions/runs/"+runId+"/attempts/"+attempt+"/jobs","jobs",token);
 const matches=jobs.filter(job=>job.name==="finalize-review");
 assert(matches.length===1,"Expected exactly one current finalize-review job.");
 return matches[0];
}
async function priorArtifact(repo,branch,ref,currentRunId,currentRunNumber,workflowRef,token,api){
 const searchBranches=branch==="main"?["main"]:[branch,"main"];
 for(const sourceBranch of searchBranches){
 const runs=await apiList(api+"/repos/"+repo+"/actions/runs?branch="+encodeURIComponent(sourceBranch)+"&status=completed","workflow_runs",token);
 const candidates=runs.filter(run=>
  run.id!==Number(currentRunId)&&run.path===WORKFLOW_FILE&&run.head_branch===sourceBranch&&
  run.head_repository?.full_name===repo&&run.head_sha&&run.status==="completed"
 ).sort((a,b)=>Number(b.run_number)-Number(a.run_number));
 for(const run of candidates){
  const artifacts=await apiList(api+"/repos/"+repo+"/actions/runs/"+run.id+"/artifacts","artifacts",token);
  const matches=artifacts.filter(item=>item.name===ARTIFACT_NAME);
  const active=matches.filter(item=>item.expired!==true&&Date.parse(item.expires_at||"")>Date.now());
  if(matches.length>1&&active.length>1)throw new Error("Multiple active visual baseline artifacts found for run "+run.run_number+".");
  if(!active.length)continue;
  const artifact=active[0];
  if(artifact.workflow_run?.id!==run.id)throw new Error("Previous visual baseline artifact is bound to a different workflow run.");
  const jobs=await apiList(api+"/repos/"+repo+"/actions/runs/"+run.id+"/attempts/"+run.run_attempt+"/jobs","jobs",token);
  const producerDecision=selectPriorBaselineProducer(jobs);
  if(!producerDecision.eligible){
   console.warn("VISUAL_BASELINE_HISTORY_SKIPPED "+JSON.stringify({
    run_id:run.id,run_number:run.run_number,artifact_id:artifact.id,
    producer_job_id:producerDecision.producer.id,
    producer_conclusion:producerDecision.producer.conclusion,
    reason:producerDecision.reason
   }));
   continue;
  }
  const producer=producerDecision.producer;
  const url=api+"/repos/"+repo+"/actions/artifacts/"+artifact.id+"/zip";
  const response=await fetch(url,{headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":API_VERSION,"User-Agent":"pps-visual-baseline-memory"},signal:AbortSignal.timeout(120000)});
  if(!response.ok)throw new Error("Previous baseline download failed with HTTP "+response.status+".");
  const bytes=Buffer.from(await response.arrayBuffer());
  const actual="sha256:"+digest(bytes);
  if(actual!==artifact.digest)throw new Error("Previous baseline ZIP digest mismatch.");
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),"pps-baseline-previous-"));
  try{
   const zip=path.join(temp,"previous.zip");fs.writeFileSync(zip,bytes);
   const members=execFileSync("unzip",["-Z1",zip],{encoding:"utf8",maxBuffer:16*1024*1024}).trim().split(/\r?\n/).filter(item=>item&&!item.endsWith("/"));
   const indexBytes=execFileSync("unzip",["-p",zip,"visual-baseline-index.json"],{encoding:"buffer",maxBuffer:32*1024*1024});
   const provenanceBytes=execFileSync("unzip",["-p",zip,"baseline-artifact-provenance.json"],{encoding:"buffer",maxBuffer:1024*1024});
   const index=JSON.parse(indexBytes.toString("utf8"));
   const provenance=JSON.parse(provenanceBytes.toString("utf8"));
   const expected=["baseline-artifact-provenance.json","visual-baseline-index.json"].sort();
   if(index.schema===2){
    for(const entry of index.entries){
     for(const screenshot of entry.evidence?.screenshots||[]){
      if(screenshot.memory_path)expected.push(screenshot.memory_path);
     }
    }
    for(const item of index.comparison_manifest||[]){
     if(item.before_path)expected.push(item.before_path);
     if(item.after_path)expected.push(item.after_path);
    }
    expected.push("visual-comparison-manifest.json","COMPARISON-REVIEW.md");
   }
   assert(stable(members.slice().sort())===stable(expected.sort()),"Previous baseline ZIP contains unexpected or missing files.");
   const runInfo={
    id:run.id,run_number:run.run_number,run_attempt:run.run_attempt,head_sha:run.head_sha,
    repository:repo,branch:sourceBranch,ref:"refs/heads/"+sourceBranch,path:run.path,
    workflow_ref:repo+"/"+WORKFLOW_FILE+"@refs/heads/"+sourceBranch
   };
   validatePreviousBundle({index,provenance,run:runInfo,artifact,indexBytes});
   return {index,artifact,producer,run,branch:sourceBranch,zip_digest:actual};
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
 }
 }
 return null;
}
function readOption(name,fallback=null){
 const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]??fallback:fallback;
}
async function main(){
 const indexPath=path.resolve(readOption("--index","artifacts/final-review/visual-baseline-memory/current-index.json"));
 const outDir=path.resolve(readOption("--out-dir","artifacts/final-review/visual-baseline-memory"));
 const token=process.env.GITHUB_TOKEN;
 const repo=process.env.GITHUB_REPOSITORY;
 const runId=Number(process.env.GITHUB_RUN_ID);
 const runNumber=Number(process.env.GITHUB_RUN_NUMBER);
 const attempt=Number(process.env.GITHUB_RUN_ATTEMPT);
 const sourceSha=process.env.GITHUB_SHA;
 const ref=process.env.GITHUB_REF;
 const branch=ref?.startsWith("refs/heads/")?ref.slice("refs/heads/".length):null;
 const api=(process.env.GITHUB_API_URL||"https://api.github.com").replace(/\/+$/,"");
 assert(token&&repo&&runId>0&&runNumber>0&&attempt>0&&sourceSha&&ref&&branch,"Current GitHub run identity/token is incomplete or not a branch ref.");
 const current=JSON.parse(fs.readFileSync(indexPath,"utf8"));
 assert(current.schema===1&&Array.isArray(current.entries)&&current.identity?.repository===repo&&current.identity?.branch===ref&&current.identity?.source_sha256===sourceSha,"Current baseline index is not bound to this exact run source.");
 if(path.resolve(indexPath)!==path.resolve(outDir,"visual-baseline-index.json")&&fs.existsSync(indexPath))fs.unlinkSync(indexPath);
 const prior=await priorArtifact(repo,branch,ref,runId,runNumber,repo+"/"+WORKFLOW_FILE+"@"+ref,token,api);
 const merged=mergeBaselineEntries(prior?.index.entries||[],current.entries);
 const producer=await currentProducerJob(repo,runId,attempt,token,api);
 const workflowBlob=execFileSync("git",["rev-parse","HEAD:"+WORKFLOW_FILE],{encoding:"utf8"}).trim();
 const inherited=prior?{
  repository:repo,branch:prior.branch,run_id:prior.run.id,run_number:prior.run.run_number,
  source_sha256:prior.run.head_sha,artifact_id:prior.artifact.id,artifact_name:prior.artifact.name,
  artifact_digest:prior.artifact.digest,expires_at:prior.artifact.expires_at,
  producer_job_id:prior.producer.id,producer_job_name:prior.producer.name
 }:null;
 const index={
  schema:1,generated_at:new Date().toISOString(),identity:current.identity,
  summary:{
   current:current.summary,
   historical_entries:prior?.index.entries?.length||0,
   merged_entries:merged.length,
   baseline_history_artifact_found:Boolean(prior)
  },
  entries:merged,
  scenario_decisions:current.scenario_decisions||[],
  sources:{
   current_evidence:current.source_evidence||null,
   prior_memory_artifact:inherited
  },
  notes:[
   ...(current.notes||[]),
   "Memory is stored in a GitHub Actions artifact with 30-day retention; it is not indefinite.",
   "This artifact persists objective scenario evidence only. It does not itself skip Playwright or replace a requested full audit."
  ]
 };
 fs.mkdirSync(outDir,{recursive:true});
 const indexBytes=Buffer.from(JSON.stringify(index,null,2)+"\n","utf8");
 fs.writeFileSync(path.join(outDir,"visual-baseline-index.json"),indexBytes);
 const provenance={
  schema:1,repository:repo,ref,branch,run_id:runId,run_number:runNumber,
  run_attempt:attempt,source_sha256:sourceSha,workflow_file:WORKFLOW_FILE,
  workflow_ref:repo+"/"+WORKFLOW_FILE+"@"+ref,workflow_sha:sourceSha,
  workflow_blob_sha:workflowBlob,producer_job_name:"finalize-review",
  producer_job_id:Number(producer.id),producer_job_conclusion:producer.conclusion,
  artifact_name:ARTIFACT_NAME,index_sha256:digest(indexBytes),
  current_suite:current.identity.suite,current_diagnostic_only:current.identity.diagnostic_only===true,
  inherited_from:inherited,generated_at:new Date().toISOString()
 };
 fs.writeFileSync(path.join(outDir,"baseline-artifact-provenance.json"),JSON.stringify(provenance,null,2)+"\n");
 console.log("VISUAL_BASELINE_PERSISTENCE "+JSON.stringify({
  current_entries:current.entries.length,historical_entries:prior?.index.entries?.length||0,
  merged_entries:merged.length,prior_artifact:prior?.artifact.id||null,
  producer_job_id:producer.id,artifact_name:ARTIFACT_NAME
 }));
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(new URL(import.meta.url).pathname)){
 main().catch(error=>{console.error("VISUAL_BASELINE_PERSISTENCE_BLOCKED "+(error.stack||error));process.exitCode=1;});
}
