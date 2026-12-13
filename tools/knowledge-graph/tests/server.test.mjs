import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {createGraph,GraphBuilder} from "../core/builder.mjs";
import {startViewerServer} from "../viewer/server.mjs";
async function fixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"kge-viewer-api-"));
 const graph=createGraph({project:"api-fixture",repository:"fixture/api",sha:"f".repeat(40)});
 const builder=new GraphBuilder(graph);
 const node=builder.addNode({type:"project",key:"api",name:"API fixture",source:{path:"."}});
 const graphPath=path.join(root,"graph.json"),outDir=path.join(root,"dist");
 await fs.writeFile(graphPath,JSON.stringify(graph));
 await fs.mkdir(outDir);await fs.writeFile(path.join(outDir,"index.html"),"<!doctype html><title>fixture</title>");
 const instance=await startViewerServer({graphPath,outDir,port:0,host:"127.0.0.1"});
 t.after(async()=>{await instance.close();await fs.rm(root,{recursive:true,force:true});});
 return {base:instance.url,node};
}
test("local API lists tools and plans/executes read-only queries with graph provenance",async t=>{
 const {base,node}=await fixture(t);
 const toolsResponse=await fetch(base+"api/tools");
 assert.equal(toolsResponse.status,200);
 const tools=await toolsResponse.json();
 assert.equal(tools.policy,"read-only-queries-only");
 assert.ok(tools.tools.some(tool=>tool.id==="graph.node"&&tool.mode==="read-only"));
 const planResponse=await fetch(base+"api/plan",{method:"POST",headers:{"Content-Type":"application/json; charset=utf-8"},body:JSON.stringify({steps:[{id:"inspect",tool:"graph.node",input:{id:node.id}}]})});
 assert.equal(planResponse.status,200);
 const plan=await planResponse.json();
 assert.equal(plan.steps[0].status,"ready");
 assert.equal(plan.steps[0].support.nodeIds[0],node.id);
 const resultResponse=await fetch(base+"api/execute",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({plan})});
 assert.equal(resultResponse.status,200);
 const result=await resultResponse.json();
 assert.equal(result.policy,"read-only-queries-only");
 assert.equal(result.summary.ok,true);
 assert.equal(result.results[0].status,"completed");
 assert.match(result.results[0].resultSha256,/^[a-f0-9]{64}$/);
});
test("local API rejects unknown tools, cross-origin requests and oversized payloads",async t=>{
 const {base,node}=await fixture(t);
 const unknown=await fetch(base+"api/plan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({steps:[{id:"bad",tool:"shell.exec",input:{command:"echo unsafe"}}]})});
 assert.equal(unknown.status,400);
 const crossOrigin=await fetch(base+"api/plan",{method:"POST",headers:{"Content-Type":"application/json",Origin:"https://attacker.example"},body:JSON.stringify({steps:[{id:"inspect",tool:"graph.node",input:{id:node.id}}]})});
 assert.equal(crossOrigin.status,403);
 const oversized=await fetch(base+"api/plan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({steps:[],padding:"x".repeat(140*1024)})});
 assert.equal(oversized.status,413);
});
test("local API rejects writes and non-JSON payloads",async t=>{
 const {base}=await fixture(t);
 const getPlan=await fetch(base+"api/plan");
 assert.equal(getPlan.status,405);
 const textBody=await fetch(base+"api/execute",{method:"POST",headers:{"Content-Type":"text/plain"},body:"{}"});
 assert.equal(textBody.status,415);
});
