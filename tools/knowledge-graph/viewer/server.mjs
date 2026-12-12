import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ExecutionEngine } from "../core/execution.mjs";

const MIME={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".json":"application/json; charset=utf-8",".ico":"image/x-icon"};
const DATA_FILES=new Set(["graph.json","diff.json","impact.json","summary.json","package-manifest.json"]);
const API_BODY_LIMIT=128*1024;
const LOOPBACK_HOSTS=new Set(["127.0.0.1","localhost","[::1]"]);
function json(res,status,payload){
 const body=Buffer.from(JSON.stringify(payload));
 res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Content-Length":body.length,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"});
 res.end(body);
}
function loopbackRequest(req){
 try{return LOOPBACK_HOSTS.has(new URL("http://"+String(req.headers.host||"")).hostname.toLowerCase());}
 catch{return false;}
}
function sameOrigin(req){
 if(!req.headers.origin)return true;
 try{return new URL(req.headers.origin).origin===new URL("http://"+String(req.headers.host||"")).origin;}
 catch{return false;}
}
async function readJsonBody(req){
 if(Number(req.headers["content-length"]||0)>API_BODY_LIMIT)throw Object.assign(new Error("Request body exceeds 128 KiB."),{status:413});
 const chunks=[];let bytes=0,oversized=false;
 for await(const chunk of req){bytes+=chunk.length;if(bytes>API_BODY_LIMIT){oversized=true;continue;}chunks.push(chunk);}
 if(oversized)throw Object.assign(new Error("Request body exceeds 128 KiB."),{status:413});
 if(!bytes)throw Object.assign(new Error("A JSON request body is required."),{status:400});
 try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}
 catch{throw Object.assign(new Error("Request body is not valid JSON."),{status:400});}
}
async function loadGraph(graphPath){
 const stat=await fs.stat(graphPath);
 if(!stat.isFile()||stat.size>25*1024*1024)throw new Error("Graph snapshot is unavailable or exceeds 25 MiB.");
 return JSON.parse(await fs.readFile(graphPath,"utf8"));
}
export async function startViewerServer({graphPath,outDir,port=4174,host="127.0.0.1"}={}) {
  if(!["127.0.0.1","::1","localhost"].includes(host))throw new Error("Graph Explorer only binds to loopback");
  const dataDir=path.dirname(graphPath),staticRoot=path.resolve(outDir);
  const server=http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url||"/","http://localhost"),pathname=decodeURIComponent(url.pathname);
      if(pathname.startsWith("/api/")){
        if(!loopbackRequest(req)||!sameOrigin(req)||req.headers["sec-fetch-site"]==="cross-site"){
          json(res,403,{error:"Cross-origin or non-loopback API request rejected."});return;
        }
        if(pathname==="/api/tools"&&req.method==="GET"){
          const graph=await loadGraph(graphPath),engine=new ExecutionEngine(graph);
          json(res,200,{policy:"read-only-queries-only",graphDigest:graph.digest||null,tools:engine.registry.list()});return;
        }
        if(!["/api/plan","/api/execute"].includes(pathname)){json(res,404,{error:"API route not found."});return;}
        if(req.method!=="POST"){json(res,405,{error:"Method not allowed."});return;}
        if(!/^application\\/json(?:\\s*;|$)/i.test(String(req.headers["content-type"]||""))){
          json(res,415,{error:"Content-Type must be application/json."});return;
        }
        const body=await readJsonBody(req),graph=await loadGraph(graphPath),engine=new ExecutionEngine(graph);
        if(pathname==="/api/plan"){
          if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(key=>key!=="steps")||!Array.isArray(body.steps)){
            json(res,400,{error:"Plan request must contain only a steps array."});return;
          }
          try{json(res,200,engine.plan(body.steps));}
          catch(error){json(res,400,{error:String(error?.message||error)});}
          return;
        }
        if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length!==1||!Object.hasOwn(body,"plan")){
          json(res,400,{error:"Execution request must contain only a plan object."});return;
        }
        try{json(res,200,await engine.execute(body.plan));}
        catch(error){json(res,400,{error:String(error?.message||error)});}
        return;
      }
      if(!["GET","HEAD"].includes(req.method)){res.writeHead(405);res.end();return;}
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
    }catch(error){if(error?.status){json(res,error.status,{error:error.message});return;}json(res,500,{error:"Graph Explorer request failed."});}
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
