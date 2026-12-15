#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {execFileSync} from "node:child_process";
import {validateBaselineEntry} from "./visual-baseline-memory.mjs";

const API_VERSION="2022-11-28";
function assert(condition,message){if(!condition)throw new Error(message);}
function digest(bytes){return crypto.createHash("sha256").update(bytes).digest("hex");}
function safeRelative(value,label="Archive path"){
 const normalized=String(value||"").replaceAll("\\\\","/");
 assert(normalized&&!normalized.startsWith("/")&&!/^[a-zA-Z]:/.test(normalized),label+" must be relative.");
 const parts=normalized.split("/");
 assert(parts.every(part=>part&&part!=="."&&part!==".."),label+" contains an unsafe path component.");
 return normalized;
}
function slug(value){
 const result=String(value).replace(/[^a-zA-Z0-9._-]+/g,"-").replace(/^-+|-+$/g,"");
 assert(result&&typeof value==="string","Could not create a safe path component.");
 return result;
}
function latestByScenario(entries){
 const map=new Map();
 for(const entry of entries||[]){
  const old=map.get(entry.scenario_id);
  if(!old||(Date.parse(entry.recorded_at)||0)>=(Date.parse(old.recorded_at)||0))map.set(entry.scenario_id,entry);
 }
 return map;
}
export function shouldRetainComparisonPair({changed,decision}={}) {
 return changed===true&&decision==="review-pending";
}
export function buildComparisonManifest({previousEntries,currentScenarios,currentRunId,completeAudit}){
 const previous=latestByScenario(previousEntries);
 const current=new Map((currentScenarios||[]).map(item=>[item.id,item]));
 const records=[];
 for(const [scenarioId,oldEntry] of previous){
  const now=current.get(scenarioId);
  const files=now?.viewport_evidence?.files||[];
  const oldFiles=new Map((oldEntry.evidence?.screenshots||[]).map(file=>[file.viewport_id,file]));
  for(const file of files){
   const before=oldFiles.get(file.viewport_id);
   if(!before)continue;
   records.push({
    scenario_id:scenarioId,viewport_id:file.viewport_id,
    previous_run_id:oldEntry.identity.run_id,current_run_id:Number(currentRunId),
    previous_sha256:before.sha256,current_sha256:file.sha256,
    changed:before.sha256!==file.sha256,
    decision:completeAudit&&now.status==="PASSED_CLEAN"?"clean-candidate":"review-pending",
    before_memory_path:before.memory_path||null,current_capture_path:safeRelative(file.path,"Current screenshot path")
   });
  }
 }
 return records.sort((a,b)=>a.scenario_id.localeCompare(b.scenario_id)||a.viewport_id.localeCompare(b.viewport_id));
}
function readOption(name,fallback=null){const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]??fallback:fallback;}
async function apiGet(url,token){
 const response=await fetch(url,{headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":API_VERSION,"User-Agent":"pps-visual-baseline-memory"},signal:AbortSignal.timeout(120000)});
 assert(response.ok,"GitHub API "+response.status+" for "+url);
 return response;
}
async function downloadArtifact({repo,id,expectedDigest,token,api,outPath}){
 const response=await apiGet(api+"/repos/"+repo+"/actions/artifacts/"+id+"/zip",token);
 const bytes=Buffer.from(await response.arrayBuffer());
 assert("sha256:"+digest(bytes)===expectedDigest,"Artifact ZIP digest mismatch for artifact "+id+".");
 fs.writeFileSync(outPath,bytes);
 return outPath;
}
function zipMembers(zipPath){
 return execFileSync("unzip",["-Z1",zipPath],{encoding:"utf8",maxBuffer:16*1024*1024}).trim().split(/\r?\n/).filter(Boolean);
}
function extractMember(zipPath,members,member){
 const safe=safeRelative(member);
 assert(members.has(safe),"Required screenshot is absent from archive: "+safe);
 return Buffer.from(execFileSync("unzip",["-p",zipPath,safe],{encoding:"buffer",maxBuffer:80*1024*1024}));
}
export function normalizeCurrentScreenshotPath(filePath){
 const relative=safeRelative(filePath,"Current screenshot path");
 return relative.startsWith("test-results/")
  ? relative
  : safeRelative("test-results/visual-module-coverage/"+relative,"Current screenshot path");
}
function verifyScreenshot(bytes,file,label){
 assert(bytes.length===Number(file.bytes),label+" byte count does not match its evidence.");
 assert(digest(bytes)===String(file.sha256).replace(/^sha256:/,""),label+" SHA-256 does not match its evidence.");
 return bytes;
}
function writeImage(outDir,relative,bytes){
 const rel=safeRelative(relative);
 const target=path.resolve(outDir,...rel.split("/"));
 const root=path.resolve(outDir)+path.sep;
 assert(target.startsWith(root),"Refusing to write a screenshot outside the memory directory.");
 fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.writeFileSync(target,bytes);
 return rel;
}
async function main(){
 const indexPath=path.resolve(readOption("--index","artifacts/final-review/visual-baseline-memory/visual-baseline-index.json"));
 const outDir=path.resolve(readOption("--out-dir","artifacts/final-review/visual-baseline-memory"));
 const evidenceRoot=path.resolve(readOption("--evidence-root","artifacts/raw-evidence"));
 const token=process.env.GITHUB_TOKEN,repo=process.env.GITHUB_REPOSITORY;
 const currentRunId=Number(process.env.GITHUB_RUN_ID);
 const api=(process.env.GITHUB_API_URL||"https://api.github.com").replace(/\/+$/,"");
 assert(token&&repo&&currentRunId>0,"GitHub authentication or current run identity is missing.");
 const index=JSON.parse(fs.readFileSync(indexPath,"utf8"));
 for(const entry of index.entries||[])validateBaselineEntry(entry);
 const provenancePath=path.join(outDir,"baseline-artifact-provenance.json");
 const provenance=JSON.parse(fs.readFileSync(provenancePath,"utf8"));
 assert(index&&Array.isArray(index.entries)&&provenance?.schema===1,"Current baseline index or provenance is invalid.");
 const inherited=provenance.inherited_from||null;
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"pps-visual-memory-"));
 try{
  const previousZipPath=path.join(temp,"previous-memory.zip");
  let previousIndex=null,previousMembers=new Set();
  if(inherited?.artifact_id&&inherited?.artifact_digest){
   await downloadArtifact({repo,id:Number(inherited.artifact_id),expectedDigest:inherited.artifact_digest,token,api,outPath:previousZipPath});
   previousMembers=new Set(zipMembers(previousZipPath));
   assert(previousMembers.has("visual-baseline-index.json"),"Previous memory archive has no index.");
   previousIndex=JSON.parse(execFileSync("unzip",["-p",previousZipPath,"visual-baseline-index.json"],{encoding:"utf8",maxBuffer:32*1024*1024}));
  }
  const previousEntries=previousIndex?.entries||[];
  for(const entry of previousEntries)validateBaselineEntry(entry);
  const previousByScenario=latestByScenario(previousEntries);
  const appRoot=path.join(evidenceRoot,"units","app-quality","artifacts","job-evidence");
  const coveragePath=path.join(appRoot,"visual-coverage","visual-coverage-evidence.json");
  const coverage=fs.existsSync(coveragePath)?JSON.parse(fs.readFileSync(coveragePath,"utf8")):null;
  const currentScenarios=coverage?.scenarios||[];
  const appArchives=new Map();
  async function oldScreenshot(entry,file){
   if(file.memory_path&&previousZipPath){
    const rel=safeRelative(file.memory_path,"Prior baseline memory path");
    if(previousMembers.has(rel))return verifyScreenshot(extractMember(previousZipPath,previousMembers,rel),file,"Prior baseline "+rel);
   }
   const artifact=entry.evidence?.app_quality_artifact;
   assert(artifact?.id&&artifact?.digest&&Date.parse(artifact.expires_at||"")>Date.now(),"Prior screenshot source artifact has expired or is unavailable.");
   let cached=appArchives.get(Number(artifact.id));
   if(!cached){
    const archivePath=path.join(temp,"app-quality-"+artifact.id+".zip");
    await downloadArtifact({repo,id:Number(artifact.id),expectedDigest:artifact.digest,token,api,outPath:archivePath});
    cached={path:archivePath,members:new Set(zipMembers(archivePath))};
    appArchives.set(Number(artifact.id),cached);
   }
   const rel=safeRelative(file.path,"Prior App Quality screenshot path");
   return verifyScreenshot(extractMember(cached.path,cached.members,rel),file,"Prior App Quality "+rel);
  }
  function currentScreenshot(file){
   const rel=normalizeCurrentScreenshotPath(file.path);
   const source=path.resolve(appRoot,...rel.split("/"));
   assert(source.startsWith(path.resolve(appRoot)+path.sep),"Current screenshot escapes App Quality evidence root.");
   assert(fs.existsSync(source),"Current screenshot is missing: "+rel);
   return verifyScreenshot(fs.readFileSync(source),file,"Current App Quality "+rel);
  }
  const latest=latestByScenario(index.entries);
  const cleanedEntries=[];
  fs.rmSync(path.join(outDir,"screenshots"),{recursive:true,force:true});
  fs.rmSync(path.join(outDir,"comparisons"),{recursive:true,force:true});
  fs.mkdirSync(outDir,{recursive:true});
  let storedScreenshotCount=0,omittedPreviousScenarios=0;
  for(const entry of latest.values()){
   const clone=structuredClone(entry);
   const shots=[];
   try{
    for(const file of clone.evidence?.screenshots||[]){
     const bytes=Number(clone.identity.run_id)===currentRunId?currentScreenshot(file):await oldScreenshot(clone,file);
     const rel="screenshots/"+slug(clone.scenario_id)+"/"+slug(file.viewport_id)+".png";
     const memoryPath=writeImage(outDir,rel,bytes);
     shots.push({...file,memory_path:memoryPath});
     storedScreenshotCount++;
    }
   }catch(error){
    if(Number(clone.identity.run_id)===currentRunId)throw error;
    omittedPreviousScenarios++;
    continue;
   }
   clone.evidence.screenshots=shots;
   cleanedEntries.push(clone);
  }
  const comparisonManifest=[];
  for(const current of currentScenarios){
   const oldEntry=previousByScenario.get(current.id);
   if(!oldEntry||!Array.isArray(current.viewport_evidence?.files))continue;
   const oldFiles=new Map((oldEntry.evidence?.screenshots||[]).map(file=>[file.viewport_id,file]));
   const promoted=cleanedEntries.some(entry=>entry.scenario_id===current.id&&Number(entry.identity.run_id)===currentRunId);
   for(const file of current.viewport_evidence.files){
    const before=oldFiles.get(file.viewport_id);
    if(!before)continue;
    const afterBytes=currentScreenshot(file);
    const beforeBytes=await oldScreenshot(oldEntry,before);
    const beforeSha=digest(beforeBytes),afterSha=digest(afterBytes);
    const changed=beforeSha!==afterSha;
    const item={
     scenario_id:current.id,viewport_id:file.viewport_id,
     previous_run_id:oldEntry.identity.run_id,current_run_id:currentRunId,
     decision:promoted?"baseline-promoted":"review-pending",
     changed,previous_sha256:beforeSha,current_sha256:afterSha
    };
    if(shouldRetainComparisonPair({changed,decision:item.decision})){
     const stem="comparisons/"+slug(current.id)+"/"+slug(file.viewport_id);
     item.before_path=writeImage(outDir,stem+".before.png",beforeBytes);
     item.after_path=writeImage(outDir,stem+".after.png",afterBytes);
    }
    comparisonManifest.push(item);
   }
  }
  comparisonManifest.sort((a,b)=>a.scenario_id.localeCompare(b.scenario_id)||a.viewport_id.localeCompare(b.viewport_id));
  const changed=comparisonManifest.filter(item=>item.changed);
  const retainedComparisons=changed.filter(item=>item.before_path&&item.after_path);
  const promotedChanges=changed.filter(item=>item.decision==="baseline-promoted");
  index.schema=2;
  index.entries=cleanedEntries.sort((a,b)=>a.scenario_id.localeCompare(b.scenario_id));
  index.summary={
   ...(index.summary||{}),
   historical_entries:0,
   retained_scenarios:cleanedEntries.length,
   retained_screenshots:storedScreenshotCount,
   comparison_pairs_changed:changed.length,
   comparison_pairs_retained:retainedComparisons.length,
   comparison_pairs_promoted_without_pair:promotedChanges.length,
   comparison_pairs_identical:comparisonManifest.filter(item=>!item.changed).length,
   previous_scenarios_without_recoverable_images:omittedPreviousScenarios
  };
  index.comparison_manifest=comparisonManifest;
  index.baseline_policy={
   mode:"latest-clean-baseline-per-scenario",
   promote_only_on:"complete-audit-and-clean-scenario-evidence",
   unresolved:"retain-previous-baseline-and-attach-one-run-comparison",
   history:"older-baseline-images-are-not-carried-forward"
  };
  index.notes=[...(index.notes||[]),
   "Only the newest reusable baseline is retained per scenario.",
   "Before/after images are retained only while a changed scenario is review-pending.",
   "A clean promoted scenario replaces its old baseline; superseded before/after images are not retained.",
   "Scenarios that are not clean keep their previous baseline and expose one current before/after comparison for review."
  ];
  const indexBytes=Buffer.from(JSON.stringify(index,null,2)+"\n");
  fs.writeFileSync(indexPath,indexBytes);
  const comparisonJson=Buffer.from(JSON.stringify({schema:1,repository:repo,run_id:currentRunId,records:comparisonManifest},null,2)+"\n");
  fs.writeFileSync(path.join(outDir,"visual-comparison-manifest.json"),comparisonJson);
  const lines=[
   "# Visual baseline comparison",
   "",
   "This report compares the previous reusable screenshot with the current capture for the same scenario and viewport.",
   "Only the latest clean baseline per scenario is retained. Old comparison pairs are not copied into the next memory package.",
   "A changed pair is a review resource, not an automatic assertion that the new design is better.",
   "",
   "## Summary",
   "",
   "- Retained baseline scenarios: "+cleanedEntries.length,
   "- Retained baseline screenshots: "+storedScreenshotCount,
   "- Changed screenshot observations: "+changed.length,
   "- Retained before/after pairs awaiting review: "+retainedComparisons.length,
   "- Promoted changes without duplicate pairs: "+promotedChanges.length,
   "- Byte-identical pairs: "+comparisonManifest.filter(item=>!item.changed).length,
   "- Unresolved scenarios keep their previous baseline: yes",
   "",
   "## Changed pairs",
   ""
  ];
  if(!retainedComparisons.length)lines.push("No unresolved changed before/after pairs require retention.");
  for(const item of retainedComparisons){
   lines.push("### "+item.scenario_id+" — "+item.viewport_id);
   lines.push("");
   lines.push("- Decision: "+item.decision);
   lines.push("- Before: "+item.before_path);
   lines.push("- After: "+item.after_path);
   lines.push("");
  }
  fs.writeFileSync(path.join(outDir,"COMPARISON-REVIEW.md"),lines.join("\n")+"\n");
  provenance.index_sha256=digest(indexBytes);
  provenance.baseline_screenshot_count=storedScreenshotCount;
  provenance.comparison_pair_count=retainedComparisons.length;
  provenance.comparison_change_count=changed.length;
  provenance.baseline_policy=index.baseline_policy;
  fs.writeFileSync(provenancePath,JSON.stringify(provenance,null,2)+"\n");
  console.log("VISUAL_BASELINE_COMPACTION "+JSON.stringify({
   retained_scenarios:cleanedEntries.length,retained_screenshots:storedScreenshotCount,
   changed_pairs:changed.length,retained_comparison_pairs:retainedComparisons.length,
   promoted_without_pairs:promotedChanges.length,identical_pairs:comparisonManifest.length-changed.length,
   omitted_previous_scenarios:omittedPreviousScenarios,
   previous_artifact_id:inherited?.artifact_id||null,previous_branch:inherited?.branch||null
  }));
 }finally{
  fs.rmSync(temp,{recursive:true,force:true});
 }
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(new URL(import.meta.url).pathname)){
 main().catch(error=>{console.error("VISUAL_BASELINE_COMPACTION_BLOCKED "+(error.stack||error));process.exitCode=1;});
}
