import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const directory=path.dirname(fileURLToPath(import.meta.url));
const repoRoot=path.resolve(directory,"../../..");
const allowed=new Set(["graph.json","diff.json","impact.json","summary.json","package-manifest.json"]);
function graphDataPlugin(){
  const handler=async(req,res,next)=>{
    const url=new URL(req.url||"/","http://localhost");
    if(!url.pathname.startsWith("/data/"))return next();
    const name=url.pathname.slice(6);
    if(!allowed.has(name)){res.statusCode=404;res.end("Not found");return;}
    const outDir=path.resolve(process.env.KGE_OUT||"artifacts/knowledge-graph");
    const graphPath=path.resolve(process.env.KGE_GRAPH||path.join(outDir,"graph.json"));
    const source=name==="graph.json"?graphPath:path.join(outDir,name);
    if(source!==outDir&&!source.startsWith(outDir+path.sep)&&name!=="graph.json"){res.statusCode=400;res.end("Unsafe path");return;}
    try{
      const stat=await fs.stat(source);
      if(!stat.isFile()||stat.size>25*1024*1024){res.statusCode=413;res.end("Data file rejected");return;}
      res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
      res.end(await fs.readFile(source));
    }catch{res.statusCode=404;res.end("Graph data not found. Build a KGE snapshot first.");}
  };
  return {name:"kge-graph-data",configureServer(server){server.middlewares.use(handler);},configurePreviewServer(server){server.middlewares.use(handler);}};
}
export default defineConfig({
  root:directory,base:"/",
  plugins:[react(),graphDataPlugin()],
  server:{host:"127.0.0.1",port:4174,strictPort:true},
  preview:{host:"127.0.0.1",port:4174,strictPort:true},
  build:{outDir:path.join(directory,"dist"),emptyOutDir:true,sourcemap:true}
});
