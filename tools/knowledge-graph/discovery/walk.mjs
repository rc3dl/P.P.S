import fs from "node:fs/promises";
import path from "node:path";
import { sha256 } from "../core/normalize.mjs";

const SKIP_DIRS=new Set([".git","node_modules","dist","build","coverage",".next",".vercel","playwright-report","test-results","__pycache__",".pytest_cache",".turbo","generated"]);
const ALLOWED_EXT=new Set([".json",".yaml",".yml",".md",".markdown",".js",".jsx",".mjs",".cjs",".ts",".tsx",".py",".css",".html",".toml"]);
const SENSITIVE=/(^|\/)(\.env(?:\..*)?|secrets?(?:\..*)?|credentials?(?:\..*)?|private(?:[-_.]?key)?(?:\..*)?|id_rsa(?:\.pub)?|id_ed25519(?:\.pub)?)$/i;
const MAX_FILE_BYTES=1024*1024,MAX_FILES=12000,MAX_DEPTH=28;

export async function discoverFiles(root,{maxFileBytes=MAX_FILE_BYTES,maxFiles=MAX_FILES}={}) {
  const absolute=path.resolve(root),files=[],skipped=[],visited=new Set();
  async function walk(dir,depth) {
    if(depth>MAX_DEPTH){skipped.push({path:path.relative(absolute,dir),reason:"max-depth"});return;}
    let real;
    try{real=await fs.realpath(dir);}catch{skipped.push({path:path.relative(absolute,dir),reason:"unreadable-directory"});return;}
    if(visited.has(real)){skipped.push({path:path.relative(absolute,dir),reason:"directory-cycle"});return;}
    visited.add(real);
    let entries;
    try{entries=await fs.readdir(dir,{withFileTypes:true});}catch{skipped.push({path:path.relative(absolute,dir),reason:"unreadable-directory"});return;}
    entries.sort((a,b)=>a.name.localeCompare(b.name));
    for(const entry of entries){
      const full=path.join(dir,entry.name),relative=path.relative(absolute,full).split(path.sep).join("/");
      if(entry.isSymbolicLink()){skipped.push({path:relative,reason:"symlink-not-followed"});continue;}
      if(entry.isDirectory()){
        if(SKIP_DIRS.has(entry.name)){skipped.push({path:relative,reason:"excluded-directory"});continue;}
        if(relative==="artifacts"){await walk(full,depth+1);continue;}
        if(relative.startsWith("artifacts/")&&!relative.startsWith("artifacts/skills-audit")){skipped.push({path:relative,reason:"excluded-artifact-directory"});continue;}
        if(SENSITIVE.test(relative)){skipped.push({path:relative,reason:"sensitive-path"});continue;}
        await walk(full,depth+1);
        continue;
      }
      if(!entry.isFile())continue;
      if(SENSITIVE.test(relative)){skipped.push({path:relative,reason:"sensitive-path"});continue;}
      const ext=path.extname(entry.name).toLowerCase();
      if(!ALLOWED_EXT.has(ext)){skipped.push({path:relative,reason:"unsupported-format"});continue;}
      if(files.length>=maxFiles){skipped.push({path:relative,reason:"max-file-count"});continue;}
      let stat;
      try{stat=await fs.stat(full);}catch{skipped.push({path:relative,reason:"stat-failed"});continue;}
      if(stat.size>maxFileBytes){skipped.push({path:relative,reason:"max-file-size",bytes:stat.size});continue;}
      let buffer,content;
      try{
        buffer=await fs.readFile(full);
        if(buffer.includes(0)){skipped.push({path:relative,reason:"binary-content"});continue;}
        content=new TextDecoder("utf-8",{fatal:true}).decode(buffer);
      }catch{skipped.push({path:relative,reason:"invalid-or-unreadable-text"});continue;}
      files.push({path:relative,absolutePath:full,ext,bytes:stat.size,sha256:sha256(buffer),content});
    }
  }
  await walk(absolute,0);
  return {root:absolute,files,skipped};
}
