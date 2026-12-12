import { posix } from "node:path";
import { canonicalId } from "../core/schema.mjs";

export const markdownAdapter={
  id:"markdown",formats:[".md",".markdown"],reliability:"medium",
  capabilities:["Markdown document and heading discovery","relative Markdown link references"],
  limitations:["Does not execute fenced code; complex Markdown extensions are not semantically evaluated."],
  discover({file,builder,project,lookup}) {
    const document=builder.addNode({type:"document",key:file.path,name:file.path.split("/").at(-1),description:"Markdown document",path:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"markdown",lineStart:1,lineEnd:null},metadata:{bytes:file.bytes,headings:[]}});
    lookup?.set("document:"+file.path,document.id);
    const lines=file.content.split(/\r?\n/);
    for(let i=0;i<lines.length;i++){
      const match=lines[i].match(/^#{1,6}\s+(.+?)\s*#*$/);
      if(match){
        const heading=builder.addNode({type:"reference",key:file.path+"#L"+(i+1),name:match[1],description:"Markdown heading",path:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"markdown",lineStart:i+1,lineEnd:i+1},metadata:{level:lines[i].match(/^#+/)[0].length,anchor:match[1].toLowerCase().replace(/[^a-z0-9\s-]/g,"").trim().replace(/\s+/g,"-")}});
        builder.addEdge({from:document.id,to:heading.id,type:"contains",source:{path:file.path,lineStart:i+1,lineEnd:i+1,adapter:"markdown"}});
      }
      const links=[...lines[i].matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)];
      for(const link of links){
        const target=link[1].split("#")[0];
        if(!target||/^(https?:|mailto:|#)/i.test(link[1]))continue;
        const normalized=target.replace(/^\.\//,"");
        const targetPath=posix.normalize(posix.join(file.path.includes("/")?file.path.slice(0,file.path.lastIndexOf("/")):"",normalized));
        if(targetPath===".."||targetPath.startsWith("../")||targetPath.startsWith("/"))continue;
        const targetId=lookup?.get("file:"+targetPath);
        if(targetId)builder.addEdge({from:document.id,to:targetId,type:"documents",state:"observed",source:{path:file.path,lineStart:i+1,lineEnd:i+1,adapter:"markdown"},metadata:{link:link[1]}});
        else builder.finding({code:"markdown-link-unresolved",severity:"info",message:"Markdown relative link has no indexed target: "+link[1],source:{path:file.path,lineStart:i+1}});
      }
    }
  }
};
