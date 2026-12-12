import { canonicalId } from "../core/schema.mjs";

export const pythonAdapter={
  id:"python",formats:[".py"],reliability:"medium",
  capabilities:["Python module, class, function and import discovery"],
  limitations:["Static regex parsing does not resolve dynamic imports, decorators or runtime dispatch."],
  discover({file,builder,lookup}) {
    const fileId=lookup.get("file:"+file.path),lines=file.content.split(/\r?\n/),seen=new Set();
    const add=(type,name,line,rule)=>{
      const key=file.path+":"+name;if(seen.has(key))return;seen.add(key);
      const node=builder.addNode({type,key,name,path:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"python",rule,lineStart:line,lineEnd:line}});
      builder.addEdge({from:fileId,to:node.id,type:"contains",source:{path:file.path,lineStart:line,adapter:"python",rule}});
    };
    for(let i=0;i<lines.length;i++){
      let m=lines[i].match(/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/);
      if(m){add("function",m[1],i+1,"function-definition");continue;}
      m=lines[i].match(/^\s*class\s+([A-Za-z_]\w*)/);
      if(m){add("module",m[1],i+1,"class-definition");continue;}
      m=lines[i].match(/^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/);
      if(m){
        const spec=m[1]||m[2],dep=builder.addNode({type:"dependency",key:spec,name:spec,state:"observed",source:{path:file.path,lineStart:i+1,lineEnd:i+1,sha256:file.sha256,adapter:"python",rule:"static-import"}});
        builder.addEdge({from:fileId,to:dep.id,type:"imports",source:{path:file.path,lineStart:i+1,lineEnd:i+1,adapter:"python"}});
      }
    }
  }
};
