import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { normalizeGraph,graphDigest } from "./normalize.mjs";
import { createSnapshot } from "./evolution.mjs";
import { NODE_TYPES,RELATION_TYPES,DIMENSIONS,EPISTEMIC_STATES } from "./schema.mjs";

export function toMermaid(graph) {
  const lines=["flowchart LR"],labels=new Map();
  for(const node of graph.nodes){
    const id="n"+Buffer.from(node.id).toString("hex").slice(0,20);
    labels.set(node.id,id);
    lines.push("  "+id+"[\""+String(node.name).replace(/[\"<>]/g,"").slice(0,70)+"\\n("+node.type+")\"]");
  }
  for(const edge of graph.edges)if(labels.has(edge.from)&&labels.has(edge.to))lines.push("  "+labels.get(edge.from)+" -->|"+edge.type+"| "+labels.get(edge.to));
  return lines.join("\n")+"\n";
}
export async function writeGraphPackage(graph,outDir,{validation,diff=null,impact=null,inventory=null,capabilities=null,coverage=null,evolution=null}={}) {
  const normalized=normalizeGraph(graph);normalized.digest=graphDigest(normalized);
  const snapshot=createSnapshot(normalized);
  await fs.mkdir(outDir,{recursive:true});
  const outputs={
    "graph.json":normalized,
    "snapshot.json":snapshot,
    "schema.json":{schemaVersion:normalized.schemaVersion,nodeTypes:[...NODE_TYPES].sort(),relationTypes:[...RELATION_TYPES].sort(),dimensions:[...DIMENSIONS].sort(),epistemicStates:[...EPISTEMIC_STATES].sort()},
    "validation.json":validation||{ok:true,errors:[],warnings:[]},
    "diff.json":diff||{from:null,to:normalized.meta.sha,empty:true},
    "impact.json":impact||{changed:[],affected:[],recommendedTests:[],mandatoryTests:[]},
    "inventory.json":inventory||{nodes:normalized.nodes.length,edges:normalized.edges.length},
    "capabilities.json":capabilities||{total:normalized.nodes.filter(n=>n.type==="capability").length,items:normalized.nodes.filter(n=>n.type==="capability")},
    "coverage.json":coverage||{nodesWithoutValidation:[]},
    "evolution.json":evolution||{orphanNodes:[],staleEvidence:[],invalidNodes:[],danglingReferences:[],proposals:[]},
    "provenance.json":{sources:normalized.sources,nodes:normalized.nodes.filter(n=>n.provenance?.source).map(n=>({id:n.id,...n.provenance}))},
    "summary.json":{schemaVersion:normalized.schemaVersion,engineVersion:normalized.engineVersion,project:normalized.project,repository:normalized.meta.repository,sha:normalized.meta.sha,runId:normalized.meta.runId,runAttempt:normalized.meta.runAttempt,digest:normalized.digest,nodeCount:normalized.nodes.length,edgeCount:normalized.edges.length,dimensions:Object.fromEntries(["structural","functional","operational","evidence"].map(d=>[d,normalized.nodes.filter(n=>n.dimension===d).length]))}
  };
  for(const [name,value] of Object.entries(outputs))await fs.writeFile(path.join(outDir,name),JSON.stringify(value,null,2)+"\n","utf8");
  await fs.writeFile(path.join(outDir,"graph.mmd"),toMermaid(normalized),"utf8");
  const names=[...Object.keys(outputs),"graph.mmd"].sort(),entries=[];
  for(const name of names){const bytes=await fs.readFile(path.join(outDir,name));entries.push({path:name,bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")});}
  await fs.writeFile(path.join(outDir,"package-manifest.json"),JSON.stringify({schemaVersion:1,engineVersion:normalized.engineVersion,repository:normalized.meta.repository,sha:normalized.meta.sha,runId:normalized.meta.runId,runAttempt:normalized.meta.runAttempt,graphDigest:normalized.digest,files:entries},null,2)+"\n","utf8");
  return outputs["summary.json"];
}
