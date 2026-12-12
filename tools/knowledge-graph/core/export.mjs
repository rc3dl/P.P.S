import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { normalizeGraph,graphDigest } from "./normalize.mjs";
import { createSnapshot } from "./evolution.mjs";
import { NODE_TYPES,RELATION_TYPES,DIMENSIONS,EPISTEMIC_STATES } from "./schema.mjs";

const PACKAGE_FILES=[
  "graph.json","snapshot.json","schema.json","validation.json","diff.json","impact.json",
  "inventory.json","capabilities.json","coverage.json","evolution.json","provenance.json",
  "summary.json","graph.mmd","package-manifest.json"
];

function mermaidId(value) {
  return "n"+createHash("sha256").update(String(value)).digest("hex").slice(0,16);
}

function mermaidLabel(value) {
  return Array.from(String(value ?? "")).slice(0,70).map(character => {
    if(/[A-Za-z0-9 _.,:;()/-]/u.test(character)) return character;
    return "#"+character.codePointAt(0)+";";
  }).join("");
}

export function toMermaid(graph) {
  const lines=["flowchart LR"],labels=new Map(),used=new Set();
  for(const node of graph.nodes) {
    const id=mermaidId(node.id);
    if(used.has(id)) throw new Error("Mermaid node ID collision for "+node.id);
    used.add(id);
    labels.set(node.id,id);
    lines.push("  "+id+"[\""+mermaidLabel(String(node.name)+" ("+node.type+")")+"\"]");
  }
  for(const edge of graph.edges) {
    if(!labels.has(edge.from)||!labels.has(edge.to)) continue;
    const connector=edge.direction==="undirected"?"---":"-->";
    lines.push("  "+labels.get(edge.from)+" "+connector+"|"+mermaidLabel(edge.type)+"| "+labels.get(edge.to));
  }
  return lines.join("\n")+"\n";
}

async function prepareOutputDirectory(outDir) {
  const absolute=path.resolve(outDir);
  await fs.mkdir(absolute,{recursive:true});
  const stat=await fs.lstat(absolute);
  if(stat.isSymbolicLink()||!stat.isDirectory()) {
    throw new Error("Graph package output must be a real directory, not a symlink or file");
  }
  const existing=await fs.readdir(absolute);
  const unexpected=existing.filter(name=>!PACKAGE_FILES.includes(name));
  if(unexpected.length) {
    throw new Error("Unexpected files in graph output directory: "+unexpected.sort().join(", "));
  }
  for(const name of existing) {
    const entry=await fs.lstat(path.join(absolute,name));
    if(entry.isSymbolicLink()||!entry.isFile()) {
      throw new Error("Unsafe pre-existing graph package entry: "+name);
    }
  }
  for(const name of existing) await fs.rm(path.join(absolute,name));
  return absolute;
}

export async function writeGraphPackage(graph,outDir,{validation,diff=null,impact=null,inventory=null,capabilities=null,coverage=null,evolution=null}={}) {
  const normalized=normalizeGraph(graph);
  normalized.digest=graphDigest(normalized);
  const snapshot=createSnapshot(normalized);
  const outputDirectory=await prepareOutputDirectory(outDir);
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
  for(const [name,value] of Object.entries(outputs)) {
    await fs.writeFile(path.join(outputDirectory,name),JSON.stringify(value,null,2)+"\n","utf8");
  }
  await fs.writeFile(path.join(outputDirectory,"graph.mmd"),toMermaid(normalized),"utf8");
  const names=[...Object.keys(outputs),"graph.mmd"].sort(),entries=[];
  for(const name of names) {
    const bytes=await fs.readFile(path.join(outputDirectory,name));
    entries.push({path:name,bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")});
  }
  await fs.writeFile(
    path.join(outputDirectory,"package-manifest.json"),
    JSON.stringify({
      schemaVersion:1,engineVersion:normalized.engineVersion,repository:normalized.meta.repository,
      sha:normalized.meta.sha,runId:normalized.meta.runId,runAttempt:normalized.meta.runAttempt,
      graphDigest:normalized.digest,files:entries
    },null,2)+"\n",
    "utf8"
  );
  const actualNames=(await fs.readdir(outputDirectory)).sort();
  const expectedNames=PACKAGE_FILES.slice().sort();
  if(JSON.stringify(actualNames)!==JSON.stringify(expectedNames)) {
    throw new Error("Graph package inventory mismatch: expected "+expectedNames.join(", ")+"; got "+actualNames.join(", "));
  }
  const manifest=JSON.parse(await fs.readFile(path.join(outputDirectory,"package-manifest.json"),"utf8"));
  if(manifest.files.length!==13) throw new Error("KGE package manifest must hash exactly 13 resources");
  return outputs["summary.json"];
}
