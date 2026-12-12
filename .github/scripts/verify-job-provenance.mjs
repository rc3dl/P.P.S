#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
function arg(name){const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:null;}
function sha(file){return createHash("sha256").update(fs.readFileSync(file)).digest("hex");}
const root=path.resolve(arg("--root")||"");
const provenance=JSON.parse(fs.readFileSync(path.join(root,"artifact-provenance.json"),"utf8"));
const expected=JSON.parse(process.env.PPS_EXPECTED_PROVENANCE||"{}");
for(const key of ["repository","commit_sha","run_id","run_number","job_id","job_name","run_attempt","suite","artifact_role","artifact_name"]){
 if(provenance[key]!==expected[key])throw new Error("Artifact provenance mismatch: "+key);
}
const listed=new Map();
for(const item of provenance.files||[]){
 if(!item||typeof item.path!=="string"||item.path.startsWith("/")||item.path.includes("\\")||item.path.split("/").some(part=>!part||part==="."||part===".."))throw new Error("Unsafe artifact provenance path");
 if(listed.has(item.path))throw new Error("Duplicate artifact provenance path: "+item.path);
 listed.set(item.path,item);
}
const actual=new Map();
function walk(dir,relative){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const full=path.join(dir,entry.name),rel=relative?relative+"/"+entry.name:entry.name;
  const stat=fs.lstatSync(full);
  if(stat.isSymbolicLink())throw new Error("Symlink in downloaded job artifact: "+rel);
  if(stat.isDirectory())walk(full,rel);
  else if(stat.isFile()&&rel!=="artifact-provenance.json")actual.set(rel,{bytes:stat.size,sha256:sha(full)});
  else throw new Error("Unexpected non-regular artifact entry: "+rel);
 }
}
walk(root,"");
if(actual.size!==listed.size)throw new Error("Artifact inventory count mismatch");
for(const [file,item] of listed){
 const current=actual.get(file);
 if(!current||current.bytes!==item.bytes||current.sha256!==item.sha256)throw new Error("Artifact file integrity mismatch: "+file);
}
process.stdout.write("ARTIFACT_PROVENANCE_VERIFIED "+provenance.artifact_name+"\n");
