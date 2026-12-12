import { createHash } from "node:crypto";
import { canonicalId } from "../core/schema.mjs";
import { discoverFiles } from "../discovery/walk.mjs";
import { jsonAdapter } from "./json.mjs";
import { markdownAdapter } from "./markdown.mjs";
import { javascriptAdapter } from "./javascript.mjs";
import { pythonAdapter } from "./python.mjs";
import { yamlAdapter } from "./yaml.mjs";
import { gitAdapter } from "./git.mjs";
import { evidenceAdapter } from "./evidence.mjs";

export const ppsAdapter={
  id:"pps",formats:["P.P.S repository"],reliability:"medium",
  capabilities:["P.P.S React app, official Skills, workflows, scripts and audit evidence mapping"],
  limitations:["Semantic mapping is conservative; app capabilities are inferred from statically observed routes/components and remain unverified unless evidence edges support them."],
  async discover(context) {
    const {root,builder,project}=context;
    const scan=await discoverFiles(root);
    const projectNode=builder.addNode({type:"project",key:project,name:"P.P.S",description:"Student voting and participation platform repository",state:"observed",source:{path:"",adapter:"pps",rule:"project-adapter"},metadata:{adapter:"pps"}});
    const repo=builder.addNode({type:"repository",key:context.repository||"rc3dl/P.P.S",name:context.repository||"rc3dl/P.P.P.S",state:"observed",source:{path:".git",adapter:"pps",rule:"repository-config"}});
    builder.addEdge({from:projectNode.id,to:repo.id,type:"contains",source:{path:".",adapter:"pps",rule:"project-repository"}});
    const lookup=new Map(),filesByPath=new Map(scan.files.map(f=>[f.path,f]));
    const directories=new Set();
    for(const file of scan.files){
      const parts=file.path.split("/");
      for(let i=1;i<parts.length;i++)directories.add(parts.slice(0,i).join("/"));
    }
    for(const dir of [...directories].sort((a,b)=>a.split("/").length-b.split("/").length||a.localeCompare(b))){
      const node=builder.addNode({type:"directory",key:dir,name:partsName(dir),path:dir,state:"observed",source:{path:dir,adapter:"pps",rule:"filesystem-directory"}});
      lookup.set("directory:"+dir,node.id);
      const parent=dir.includes("/")?dir.slice(0,dir.lastIndexOf("/")):null;
      builder.addEdge({from:parent?(lookup.get("directory:"+parent)||repo.id):repo.id,to:node.id,type:"contains",source:{path:dir,adapter:"pps",rule:"filesystem-hierarchy"}});
    }
    for(const file of scan.files){
      const node=builder.addNode({type:"file",key:file.path,name:partsName(file.path),path:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"filesystem",rule:"safe-file-discovery"},metadata:{bytes:file.bytes,extension:file.ext}});
      lookup.set("file:"+file.path,node.id);
      const parent=file.path.includes("/")?file.path.slice(0,file.path.lastIndexOf("/")):null;
      builder.addEdge({from:parent?(lookup.get("directory:"+parent)||repo.id):repo.id,to:node.id,type:"contains",source:{path:file.path,sha256:file.sha256,adapter:"filesystem",rule:"file-parent"}});
      builder.addSource({path:file.path,sha256:file.sha256,adapter:"filesystem",bytes:file.bytes});
      if(file.path.startsWith("src/")) {
        const module=builder.addNode({type:"module",key:file.path,name:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"pps",rule:"src-module"},metadata:{language:file.ext}});
        builder.addEdge({from:node.id,to:module.id,type:"implements",source:{path:file.path,adapter:"pps",rule:"source-module"}});
      }
    }
    for(const file of scan.files){
      const common={...context,root,project,builder,lookup,file};
      if(file.ext===".json")jsonAdapter.discover(common);
      else if([".md",".markdown"].includes(file.ext))markdownAdapter.discover(common);
      else if([".js",".jsx",".mjs",".cjs",".ts",".tsx"].includes(file.ext))javascriptAdapter.discover(common);
      else if(file.ext===".py")pythonAdapter.discover(common);
      else if([".yaml",".yml"].includes(file.ext))yamlAdapter.discover(common);
    }
    for(const [id,adapter] of [["javascript",javascriptAdapter],["python",pythonAdapter],["yaml",yamlAdapter],["markdown",markdownAdapter],["json",jsonAdapter]]) {
      builder.graph.findings.push({code:"adapter-capability",severity:"info",message:adapter.id+" discovery: "+adapter.capabilities.join("; "),source:{path:"tools/knowledge-graph/adapters/"+id+".mjs"}});
    }
    await gitAdapter.discover({...context,root,builder,project});
    await evidenceAdapter.discover({...context,root,builder,project});
    for(const skip of scan.skipped.slice(0,500))builder.finding({code:"source-excluded",severity:"info",message:"Source omitted by safety policy: "+skip.reason,source:{path:skip.path},metadata:{bytes:skip.bytes||null}});
    if(scan.skipped.length>500)builder.finding({code:"source-exclusion-truncated",severity:"warning",message:"More than 500 source exclusions; detailed list truncated.",metadata:{count:scan.skipped.length}});
    builder.graph.findings.push({code:"discovery-summary",severity:"info",message:"Safe static discovery completed.",source:{path:"."},metadata:{fileCount:scan.files.length,skippedCount:scan.skipped.length}});
  }
};
function partsName(value){return String(value).split("/").at(-1);}
