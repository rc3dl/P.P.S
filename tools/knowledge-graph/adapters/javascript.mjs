import path from "node:path";

// Relative imports point at repository files; linking them is what makes dependents and impact answerable.
function resolveImport(from,target,lookup){
  if(!target.startsWith("."))return null;
  const base=path.posix.join(path.posix.dirname(from),target);
  const endings=["",".js",".jsx",".mjs",".cjs",".ts",".tsx",".json","/index.js","/index.jsx","/index.mjs","/index.ts","/index.tsx"];
  for(const ending of endings){const id=lookup.get("file:"+base+ending);if(id)return id;}
  return null;
}

export const javascriptAdapter={
  id:"javascript",formats:[".js",".jsx",".mjs",".cjs",".ts",".tsx"],reliability:"medium",
  capabilities:["Static imports/exports","function/class and React component declarations","literal page-state and route references"],
  limitations:["Regex-based static analysis; dynamic imports, computed call targets and full AST semantics are not resolved."],
  discover({file,builder,project,lookup}) {
    const fileId=lookup.get("file:"+file.path),lines=file.content.split(/\r?\n/),seen=new Set();
    const add=(type,name,line,rule,metadata={})=>{
      const key=file.path+":"+name;
      if(seen.has(key))return;
      seen.add(key);
      const node=builder.addNode({type,key,name,path:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"javascript",rule,lineStart:line,lineEnd:line},metadata});
      builder.addEdge({from:fileId,to:node.id,type:"contains",source:{path:file.path,lineStart:line,lineEnd:line,adapter:"javascript",rule}});
      lookup.set(type+":"+name,node.id);
    };
    for(let i=0;i<lines.length;i++){
      const line=lines[i];
      const imp=line.match(/^\s*import\s+(?:[^'"]+\s+from\s+)?["']([^"']+)["']/);
      if(imp){
        const target=imp[1];
        const localId=resolveImport(file.path,target,lookup);
        const dep=localId?{id:localId}:builder.addNode({type:"dependency",key:target,name:target,state:"observed",source:{path:file.path,lineStart:i+1,lineEnd:i+1,sha256:file.sha256,adapter:"javascript",rule:"static-import"},metadata:{external:!target.startsWith(".")}});
        builder.addEdge({from:fileId,to:dep.id,type:"imports",source:{path:file.path,lineStart:i+1,lineEnd:i+1,adapter:"javascript"},metadata:{specifier:target}});
      }
      let match=line.match(/^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/);
      if(match){const name=match[1];add(/^[A-Z]/.test(name)?"component":"function",name,i+1,"function-declaration");continue;}
      match=line.match(/^\s*(?:export\s+)?class\s+([A-Za-z_$][\w$]*)/);
      if(match){add("component",match[1],i+1,"class-declaration");continue;}
      match=line.match(/^\s*(?:export\s+)?const\s+([A-Z][A-Za-z0-9_$]*)\s*=\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/);
      if(match)add("component",match[1],i+1,"react-component-arrow");
      match=line.match(/(?:page\s*===\s*["']|navigate\(["'])(inicio|votaciones|resultados|admin)["']/);
      if(match){
        const route=builder.addNode({type:"route",key:match[1],name:"/"+match[1],path:file.path,state:"observed",source:{path:file.path,lineStart:i+1,lineEnd:i+1,sha256:file.sha256,adapter:"javascript",rule:"literal-app-route"},metadata:{routeKey:match[1]}});
        builder.addEdge({from:fileId,to:route.id,type:"contains",source:{path:file.path,lineStart:i+1,adapter:"javascript"}});
      }
      const testId=line.match(/(?:describe|test)\(\s*["']([^"']+)["']/);
      if(testId&&(file.path.includes("test")||file.path.includes("spec"))){
        add("test_suite",testId[1],i+1,"test-suite-declaration");
      }
    }
  }
};
