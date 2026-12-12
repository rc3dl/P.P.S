#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

function option(name,fallback=null){
  const i=process.argv.indexOf(name);
  return i>=0&&process.argv[i+1]&&!process.argv[i+1].startsWith("--")?process.argv[i+1]:fallback;
}
function sha(file){return createHash("sha256").update(fs.readFileSync(file)).digest("hex");}
function inventory(root){
  const files=[];
  function visit(dir,relative){
    const entries=fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name));
    for(const entry of entries){
      const full=path.join(dir,entry.name),rel=relative?relative+"/"+entry.name:entry.name;
      const stat=fs.lstatSync(full);
      if(stat.isSymbolicLink())throw new Error("Artifact evidence cannot contain symbolic links: "+rel);
      if(stat.isDirectory())visit(full,rel);
      else if(stat.isFile()&&rel!=="artifact-provenance.json")files.push({path:rel,bytes:stat.size,sha256:sha(full)});
      else if(!stat.isFile())throw new Error("Artifact evidence contains a non-regular entry: "+rel);
    }
  }
  visit(root,"");
  return files;
}
async function apiJobs(){
  const repo=process.env.GITHUB_REPOSITORY,run=process.env.GITHUB_RUN_ID,attempt=process.env.GITHUB_RUN_ATTEMPT;
  const token=process.env.GITHUB_TOKEN,api=(process.env.GITHUB_API_URL||"https://api.github.com").replace(/\/+$/,"");
  if(!repo||!run||!attempt||!token)throw new Error("Missing GitHub run identity or actions:read token");
  const result=[];
  for(let page=1;page<=1000;page++){
    const url=api+"/repos/"+repo+"/actions/runs/"+run+"/attempts/"+attempt+"/jobs?per_page=100&page="+page;
    const response=await fetch(url,{headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28","User-Agent":"pps-job-provenance"},signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw new Error("GitHub Jobs API "+response.status);
    const data=await response.json();
    if(!Array.isArray(data.jobs))throw new Error("GitHub Jobs API returned an invalid page");
    result.push(...data.jobs);
    if(data.jobs.length<100)return result;
  }
  throw new Error("GitHub Jobs API pagination limit exceeded");
}
const jobKey=process.env.PPS_JOB_NAME||process.env.GITHUB_JOB;
const root=path.resolve(option("--root"));
const role=option("--role");
const artifactName=option("--artifact-name");
const suite=process.env.PPS_SUITE||"full";
if(!root||!role||!artifactName||!jobKey)throw new Error("Usage: write-job-provenance.mjs --root DIR --role ROLE --artifact-name NAME");
const stat=fs.lstatSync(root);
if(stat.isSymbolicLink()||!stat.isDirectory()||fs.realpathSync(root)!==root)throw new Error("Provenance root must be a real, non-symlink directory path");
const jobs=await apiJobs();
const matches=jobs.filter(job=>job.name===jobKey);
if(matches.length!==1)throw new Error("Expected one current-attempt job named "+jobKey+"; found "+matches.length);
const job=matches[0];
const record={
  schema:1,repository:process.env.GITHUB_REPOSITORY,commit_sha:process.env.GITHUB_SHA,
  run_id:Number(process.env.GITHUB_RUN_ID),run_number:Number(process.env.GITHUB_RUN_NUMBER),
  run_attempt:Number(process.env.GITHUB_RUN_ATTEMPT),job_id:Number(job.id),job_name:jobKey,
  suite,artifact_role:role,artifact_name:artifactName,generated_at:new Date().toISOString(),
  files:inventory(root)
};
const target=path.join(root,"artifact-provenance.json");
fs.writeFileSync(target,JSON.stringify(record,null,2)+"\n","utf8");
const output=process.env.GITHUB_OUTPUT;
if(output){
  fs.appendFileSync(output,"job_id="+record.job_id+"\njob_name="+record.job_name+"\nrun_attempt="+record.run_attempt+"\nartifact_name="+artifactName+"\nprovenance_sha256="+sha(target)+"\n");
}
process.stdout.write("PROVENANCE_OK job="+record.job_name+" id="+record.job_id+" attempt="+record.run_attempt+" role="+role+"\n");
