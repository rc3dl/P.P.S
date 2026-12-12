import { canonicalId } from "../core/schema.mjs";
import { discoverFiles } from "../discovery/walk.mjs";
import { jsonAdapter } from "./json.mjs";
import { markdownAdapter } from "./markdown.mjs";
import { javascriptAdapter } from "./javascript.mjs";
import { pythonAdapter } from "./python.mjs";
import { yamlAdapter } from "./yaml.mjs";
import { gitAdapter } from "./git.mjs";
import { evidenceAdapter } from "./evidence.mjs";

export function createGenericRepositoryAdapter({project="project",repository=""}={}) {
  return {
    id:"generic-repository",formats:["multi-format repository"],reliability:"medium",
    capabilities:["Generic project files and static source relationships"],
    limitations:["Language and framework semantics are conservative; dynamic behaviour requires execution evidence."],
    async discover(context) {
      const root=context.root||context.sourceRoot,builder=context.builder,namespace=context.project||project;
      const scan=await discoverFiles(root),lookup=new Map();
      const repoNode=builder.addNode({type:"repository",key:repository||context.repository||namespace,name:repository||context.repository||namespace,state:"observed",source:{path:".git",adapter:"generic",rule:"repository-identity"}});
      const projectNode=builder.addNode({type:"project",key:namespace,name:namespace,state:"observed",source:{path:".",adapter:"generic",rule:"project-identity"}});
      builder.addEdge({from:projectNode.id,to:repoNode.id,type:"contains",source:{path:".",adapter:"generic",rule:"project-repository"}});
      const dirs=new Set();
      for(const file of scan.files){const parts=file.path.split("/");for(let i=1;i<parts.length;i++)dirs.add(parts.slice(0,i).join("/"));}
      for(const dir of [...dirs].sort((a,b)=>a.split("/").length-b.split("/").length||a.localeCompare(b))){
        const node=builder.addNode({type:"directory",key:dir,name:dir.split("/").at(-1),path:dir,state:"observed",source:{path:dir,adapter:"filesystem",rule:"directory-entry"}});
        lookup.set("directory:"+dir,node.id);
        const parent=dir.includes("/")?dir.slice(0,dir.lastIndexOf("/")):null;
        builder.addEdge({from:parent?(lookup.get("directory:"+parent)||repoNode.id):repoNode.id,to:node.id,type:"contains",source:{path:dir,adapter:"filesystem",rule:"directory-hierarchy"}});
      }
      for(const file of scan.files){
        const node=builder.addNode({type:"file",key:file.path,name:file.path.split("/").at(-1),path:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"filesystem",rule:"safe-file-discovery"},metadata:{bytes:file.bytes,extension:file.ext}});
        lookup.set("file:"+file.path,node.id);
        const parent=file.path.includes("/")?file.path.slice(0,file.path.lastIndexOf("/")):null;
        builder.addEdge({from:parent?(lookup.get("directory:"+parent)||repoNode.id):repoNode.id,to:node.id,type:"contains",source:{path:file.path,sha256:file.sha256,adapter:"filesystem",rule:"file-parent"}});
        builder.addSource({path:file.path,sha256:file.sha256,adapter:"filesystem",bytes:file.bytes});
      }
      for(const file of scan.files){
        const data={...context,root,builder,project:namespace,lookup,file};
        if(file.ext===".json")jsonAdapter.discover(data);
        else if([".md",".markdown"].includes(file.ext))markdownAdapter.discover(data);
        else if([".js",".jsx",".mjs",".cjs",".ts",".tsx"].includes(file.ext))javascriptAdapter.discover(data);
        else if(file.ext===".py")pythonAdapter.discover(data);
        else if([".yaml",".yml"].includes(file.ext))yamlAdapter.discover(data);
      }
      await gitAdapter.discover({...context,root,builder,project:namespace,repository:repository||context.repository});
      await evidenceAdapter.discover({...context,root,builder,project:namespace});
      for(const skip of scan.skipped.slice(0,500))builder.finding({code:"source-excluded",severity:"info",message:"Source omitted by safety policy: "+skip.reason,source:{path:skip.path},metadata:{bytes:skip.bytes||null}});
      builder.finding({code:"discovery-summary",severity:"info",message:"Generic safe repository discovery completed.",source:{path:"."},metadata:{project:namespace,fileCount:scan.files.length,skippedCount:scan.skipped.length}});
    }
  };
}
