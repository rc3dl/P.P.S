import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MIME={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".json":"application/json; charset=utf-8",".ico":"image/x-icon"};
const DATA_FILES=new Set(["graph.json","diff.json","impact.json","summary.json","package-manifest.json"]);
export async function startViewerServer({graphPath,outDir,port=4174,host="127.0.0.1"}={}) {
  if(!["127.0.0.1","::1","localhost"].includes(host))throw new Error("Graph Explorer only binds to loopback");
  const dataDir=path.dirname(graphPath),staticRoot=path.resolve(outDir);
  const server=http.createServer(async(req,res)=>{
    try{
      if(!["GET","HEAD"].includes(req.method)){res.writeHead(405);res.end();return;}
      const url=new URL(req.url||"/","http://localhost"),pathname=decodeURIComponent(url.pathname);
      if(pathname.startsWith("/data/")){
        const name=pathname.slice(6);
        if(!DATA_FILES.has(name)){res.writeHead(404);res.end("Not found");return;}
        const source=name==="graph.json"?graphPath:path.join(dataDir,name);
        const stat=await fs.stat(source);
        if(!stat.isFile()||stat.size>25*1024*1024){res.writeHead(413);res.end("Data file rejected");return;}
        const data=await fs.readFile(source);
        res.writeHead(200,{"Content-Type":"application/json; charset=utf-8","Content-Length":data.length,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
        res.end(req.method==="HEAD"?undefined:data);return;
      }
      let name=pathname==="/"?"index.html":pathname.replace(/^\/+$/,"");
      const full=path.resolve(staticRoot,name);
      if(full!==staticRoot&&!full.startsWith(staticRoot+path.sep)){res.writeHead(400);res.end("Unsafe path");return;}
      let stat;
      try{stat=await fs.stat(full);}catch{res.writeHead(404);res.end("Viewer not built. Run npm run kge:viewer:build.");return;}
      const target=stat.isDirectory()?path.join(full,"index.html"):full;
      const bytes=await fs.readFile(target),ext=path.extname(target);
      res.writeHead(200,{"Content-Type":MIME[ext]||"application/octet-stream","Content-Length":bytes.length,"X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});
      res.end(req.method==="HEAD"?undefined:bytes);
    }catch{res.writeHead(500);res.end("Graph Explorer request failed");}
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(port,host,resolve);});
  const address=server.address();
  return {server,url:"http://"+host+":"+address.port+"/",close:()=>new Promise(resolve=>server.close(resolve))};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const graph=path.resolve(process.argv[2]||"artifacts/knowledge-graph/graph.json");
  const out=path.resolve(process.argv[3]||"tools/knowledge-graph/viewer/dist");
  const port=Number(process.env.PORT||4174);
  const instance=await startViewerServer({graphPath:graph,outDir:out,port,host:"127.0.0.1"});
  process.stdout.write("Graph Explorer: "+instance.url+" (loopback only)\n");
}
