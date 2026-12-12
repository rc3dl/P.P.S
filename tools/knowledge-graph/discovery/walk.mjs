import fs from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { sha256 } from "../core/normalize.mjs";

const SKIP_DIRS=new Set([".git","node_modules","dist","build","coverage",".next",".vercel","playwright-report","test-results","__pycache__",".pytest_cache",".turbo","generated"]);
const ALLOWED_EXT=new Set([".json",".yaml",".yml",".md",".markdown",".js",".jsx",".mjs",".cjs",".ts",".tsx",".py",".css",".html",".toml"]);
const SENSITIVE=/(^|\/)(\.env(?:\..*)?|secrets?(?:\..*)?|credentials?(?:\..*)?|private(?:[-_.]?key)?(?:\..*)?|id_rsa(?:\.pub)?|id_ed25519(?:\.pub)?)$/i;
const DEFAULTS={maxFileBytes:1024*1024,maxTotalBytes:128*1024*1024,maxFiles:12000,maxDepth:28,maxSkippedRecords:5000};

function validateLimit(value,name) {
  if(!Number.isSafeInteger(value)||value<1) throw new RangeError(name+" must be a positive safe integer");
}
function isWithin(parent,child) {
  const relative=path.relative(parent,child);
  return relative===""||(relative!==".."&&!relative.startsWith(".."+path.sep)&&!path.isAbsolute(relative));
}
function stableCompare(a,b) {
  return a<b?-1:a>b?1:0;
}

export async function discoverFiles(root,options={}) {
  const limits={...DEFAULTS,...options};
  for(const name of Object.keys(DEFAULTS)) validateLimit(limits[name],name);
  const absolute=path.resolve(root),rootReal=await fs.realpath(absolute);
  const files=[],skipped=[],visited=new Set();
  let totalBytes=0,droppedSkipped=0,truncated=false,haltReason=null;

  const skip=(record)=>{
    if(skipped.length<limits.maxSkippedRecords) skipped.push(record);
    else droppedSkipped++;
  };
  const halt=(reason,relative)=>{
    if(!truncated) skip({path:relative,reason});
    truncated=true;
    haltReason=reason;
  };

  async function walk(dir,depth) {
    if(truncated)return;
    const relativeDirectory=path.relative(absolute,dir).split(path.sep).join("/");
    if(depth>limits.maxDepth){skip({path:relativeDirectory,reason:"max-depth"});return;}
    let real;
    try{real=await fs.realpath(dir);}
    catch{skip({path:relativeDirectory,reason:"unreadable-directory"});return;}
    if(!isWithin(rootReal,real)){skip({path:relativeDirectory,reason:"directory-escape"});return;}
    if(visited.has(real)){skip({path:relativeDirectory,reason:"directory-cycle"});return;}
    visited.add(real);
    let entries;
    try{entries=await fs.readdir(dir,{withFileTypes:true});}
    catch{skip({path:relativeDirectory,reason:"unreadable-directory"});return;}
    entries.sort((a,b)=>stableCompare(a.name,b.name));

    for(const entry of entries) {
      if(truncated)return;
      const full=path.join(dir,entry.name);
      const relative=path.relative(absolute,full).split(path.sep).join("/");
      if(entry.isSymbolicLink()) { skip({path:relative,reason:"symlink-not-followed"});continue; }
      if(entry.isDirectory()) {
        if(SKIP_DIRS.has(entry.name)){skip({path:relative,reason:"excluded-directory"});continue;}
        if(relative==="artifacts"||relative==="artifacts/skills-audit") { await walk(full,depth+1);continue; }
        if(relative.startsWith("artifacts/")) { skip({path:relative,reason:"excluded-artifact-directory"});continue; }
        if(SENSITIVE.test(relative)){skip({path:relative,reason:"sensitive-path"});continue;}
        await walk(full,depth+1);
        continue;
      }
      if(!entry.isFile())continue;
      if(SENSITIVE.test(relative)){skip({path:relative,reason:"sensitive-path"});continue;}
      const ext=path.extname(entry.name).toLowerCase();
      if(!ALLOWED_EXT.has(ext)){skip({path:relative,reason:"unsupported-format"});continue;}
      if(files.length>=limits.maxFiles){halt("max-file-count",relative);return;}

      let fileHandle,buffer,content;
      try {
        // O_NOFOLLOW prevents a last-component symlink swap between Dirent inspection and open.
        const flags=constants.O_RDONLY|(constants.O_NOFOLLOW||0);
        fileHandle=await fs.open(full,flags);
        const stat=await fileHandle.stat();
        if(!stat.isFile()){skip({path:relative,reason:"not-regular-file"});continue;}
        if(stat.size>limits.maxFileBytes){skip({path:relative,reason:"max-file-size",bytes:stat.size});continue;}
        if(totalBytes+stat.size>limits.maxTotalBytes){halt("max-total-bytes",relative);return;}
        buffer=await fileHandle.readFile();
        if(buffer.length>limits.maxFileBytes){skip({path:relative,reason:"max-file-size-after-read",bytes:buffer.length});continue;}
        if(totalBytes+buffer.length>limits.maxTotalBytes){halt("max-total-bytes",relative);return;}
        if(buffer.includes(0)){skip({path:relative,reason:"binary-content"});continue;}
        content=new TextDecoder("utf-8",{fatal:true}).decode(buffer);
        const after=await fileHandle.stat();
        if(after.dev!==stat.dev||after.ino!==stat.ino||after.size!==buffer.length) {
          skip({path:relative,reason:"file-changed-during-read"});continue;
        }
        files.push({path:relative,absolutePath:full,ext,bytes:buffer.length,sha256:sha256(buffer),content});
        totalBytes+=buffer.length;
      } catch(error) {
        const code=error?.code;
        skip({path:relative,reason:code==="ELOOP"?"symlink-not-followed":"invalid-or-unreadable-text"});
      } finally {
        await fileHandle?.close().catch(()=>{});
      }
    }
  }

  await walk(absolute,0);
  return {
    root:absolute,files,skipped,totalBytes,truncated,haltReason,
    droppedSkippedRecords:droppedSkipped,
    limits:{...limits}
  };
}
