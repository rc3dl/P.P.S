#!/usr/bin/env node
import {spawnSync} from "node:child_process";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import path from "node:path";

function arg(name,fallback=null){
  const index=process.argv.indexOf(name);
  return index>=0?process.argv[index+1]??fallback:fallback;
}
function summarizeNode(node){
  return node?{id:node.id,type:node.type,name:node.name,path:node.path||null,state:node.state||null}:null;
}
function runCli(label,args){
  const cli=path.resolve("tools/knowledge-graph/cli.mjs");
  const result=spawnSync(process.execPath,[cli,...args],{
    cwd:process.cwd(),encoding:"utf8",maxBuffer:32*1024*1024
  });
  if(result.error||result.status!==0){
    throw new Error(label+" failed (exit "+result.status+"): "+(result.stderr||result.error?.message||"unknown CLI error"));
  }
  try{return JSON.parse(result.stdout);}
  catch(error){throw new Error(label+" returned invalid JSON: "+error.message+"\n"+result.stdout.slice(0,2000));}
}
const graphPath=path.resolve(arg("--graph","artifacts/knowledge-graph/graph.json"));
const previousArg=arg("--previous");
if(!previousArg)throw new Error("--previous is required for an iteration diff.");
const previousPath=path.resolve(previousArg);
const outputPath=path.resolve(arg("--out","artifacts/knowledge-graph/query-evidence.json"));
const graph=JSON.parse(await readFile(graphPath,"utf8"));
const previous=JSON.parse(await readFile(previousPath,"utf8"));
const capabilities=graph.nodes.filter(node=>node.type==="capability");
const appComponent=graph.nodes.find(node=>node.type==="component"&&node.path==="src/App.jsx"&&node.name==="App");
const dependencyManifest=graph.nodes.find(node=>node.type==="file"&&node.path==="package.json");
const workflow=graph.nodes.find(node=>node.type==="workflow"&&node.path===".github/workflows/skills-audit.yml");
if(!capabilities.length||!appComponent||!dependencyManifest||!workflow)throw new Error("Required P.P.S graph nodes are missing (capabilities, App component, package.json dependency manifest, or skills-audit workflow).");

const capabilityQueries=[];
for(const capability of capabilities){
  const route=graph.nodes.find(node=>node.type==="route"&&node.metadata?.routeKey===capability.metadata?.routeKey);
  const validations=graph.edges.filter(edge=>edge.type==="validates"&&edge.to===capability.id);
  const nodeResult=runCli("node:"+capability.id,["query","--action","node","--graph",graphPath,"--id",capability.id]);
  const connectionResult=runCli("connections:"+capability.id,["query","--action","connections","--graph",graphPath,"--id",capability.id]);
  const testResult=runCli("tests:"+capability.id,["query","--action","tests","--graph",graphPath,"--id",capability.id]);
  const pathResult=route?runCli("path:"+capability.id,["query","--action","path","--graph",graphPath,"--id",route.id,"--to",capability.id]):null;
  capabilityQueries.push({
    capability:summarizeNode(nodeResult.node),
    connections:connectionResult.connections||[],
    tests:testResult.validatingTests||[],
    path:pathResult?.path||null,
    evidence:validations.map(edge=>{
      const result=runCli("evidence:"+edge.id,["query","--action","evidence","--graph",graphPath,"--relation",edge.id]);
      return {relationId:edge.id,state:edge.state,evidence:result.evidence||[]};
    })
  });
}
const appNodeResult=runCli("node:app-component",["query","--action","node","--graph",graphPath,"--id",appComponent.id]);
const depsResult=runCli("deps",["query","--action","deps","--graph",graphPath,"--id",dependencyManifest.id,"--transitive"]);
const artifactsResult=runCli("artifacts",["query","--action","artifacts","--graph",graphPath,"--id",workflow.id]);
const unvalidated=runCli("unvalidated",["query","--action","unvalidated","--graph",graphPath]);
const unimplemented=runCli("unimplemented",["query","--action","unimplemented","--graph",graphPath]);
const diff=runCli("diff",["diff","--before",previousPath,"--after",graphPath]);
const changedNodes=[
  ...(diff.nodes?.added||[]),
  ...(diff.nodes?.modified||[]).map(item=>typeof item==="string"?item:item.id)
].filter(Boolean);
const impactTargets=changedNodes.length?changedNodes:[appComponent.id];
const impact=runCli("impact",["impact","--graph",graphPath,"--changed",impactTargets.join(",")]);
const artifactNodes=graph.nodes.filter(node=>node.type==="artifact");
const evidenceTypeNodes=graph.nodes.filter(node=>node.type==="evidence");
const evidenceDimensionNodes=graph.nodes.filter(node=>node.dimension==="evidence");
const capabilityIds=new Set(capabilities.map(node=>node.id));
const unvalidatedCapabilities=(Array.isArray(unvalidated)?unvalidated:[]).filter(node=>capabilityIds.has(node.id));
const report={
  schemaVersion:1,
  snapshot:{sha:graph.meta?.sha||null,nodeCount:graph.nodes.length,edgeCount:graph.edges.length},
  baseline:{sha:previous.meta?.sha||null},
  queries:{
    node:{appComponent:summarizeNode(appNodeResult.node),dependencyManifest:summarizeNode(dependencyManifest),capabilities:capabilityQueries.map(item=>item.capability)},
    connections:{byCapability:capabilityQueries.map(item=>({capability:item.capability?.id,connections:item.connections}))},
    deps:{source:summarizeNode(dependencyManifest),result:depsResult.dependencies||[]},
    tests:{byCapability:capabilityQueries.map(item=>({capability:item.capability?.id,tests:item.tests}))},
    artifacts:{workflow:summarizeNode(workflow),result:artifactsResult.artifacts||[],artifactNodeCount:artifactNodes.length},
    evidence:{sourceMappedRelations:capabilityQueries.flatMap(item=>item.evidence),evidenceTypeNodeCount:evidenceTypeNodes.length,evidenceDimensionNodeCount:evidenceDimensionNodes.length},
    path:{byCapability:capabilityQueries.map(item=>({capability:item.capability?.id,path:item.path}))},
    unvalidated:{count:Array.isArray(unvalidated)?unvalidated.length:0,capabilities:unvalidatedCapabilities.map(summarizeNode),sample:(Array.isArray(unvalidated)?unvalidated:[]).slice(0,30).map(summarizeNode)},
    unimplemented:{count:Array.isArray(unimplemented)?unimplemented.length:0,items:(Array.isArray(unimplemented)?unimplemented:[]).map(summarizeNode)},
    impact:{changedNodeCount:changedNodes.length,affectedCount:impact.affected?.length||0,recommendedTests:(impact.recommendedTests||[]).slice(0,40)},
    diff:{from:previous.meta?.sha||null,to:graph.meta?.sha||null,nodeAdded:diff.nodes?.added?.length||0,nodeRemoved:diff.nodes?.removed?.length||0,nodeModified:diff.nodes?.modified?.length||0,edgeAdded:diff.edges?.added?.length||0,edgeRemoved:diff.edges?.removed?.length||0,edgeModified:diff.edges?.modified?.length||0,sampleAddedNodes:(diff.nodes?.added||[]).slice(0,25),sampleModifiedNodes:(diff.nodes?.modified||[]).slice(0,25)}
  },
  findings:[]
};
if(artifactNodes.length===0){
  report.findings.push({severity:"warning",code:"kge-run-artifact-ingestion-gap",message:"No GitHub run artifact nodes are linked in this graph snapshot. The evidence files remain in separately retained workflow artifacts."});
}
if(unvalidatedCapabilities.length){
  report.findings.push({severity:"info",code:"capability-execution-proof-pending",message:"Capabilities have source-mapped E2E suites, but source mapping is not execution verification; passed-run evidence and live Supabase/RLS verification remain separate."});
}
if((Array.isArray(unimplemented)?unimplemented:[]).length){
  report.findings.push({severity:"error",code:"capability-without-implementation",message:"One or more capability nodes still lack an observed implementation edge."});
}
if(capabilityQueries.some(item=>!Array.isArray(item.tests)||item.tests.length===0)){
  report.findings.push({severity:"error",code:"capability-without-test-source-map",message:"At least one capability has no source-mapped E2E suite."});
}
await mkdir(path.dirname(outputPath),{recursive:true});
await writeFile(outputPath,JSON.stringify(report,null,2)+"\n","utf8");
const markdown=[
  "# P.P.S Knowledge Graph — query evidence",
  "",
  "- Snapshot: `"+(report.snapshot.sha||"unknown")+"`",
  "- Baseline: `"+(report.baseline.sha||"unknown")+"`",
  "- Nodes / edges: "+report.snapshot.nodeCount+" / "+report.snapshot.edgeCount,
  "- Capabilities: "+capabilities.length,
  "- Unimplemented capabilities: "+report.queries.unimplemented.count,
  "- Unvalidated nodes: "+report.queries.unvalidated.count,
  "- Artifact nodes: "+artifactNodes.length,
  "- Evidence-type nodes: "+evidenceTypeNodes.length+"; evidence-dimension nodes: "+evidenceDimensionNodes.length,
  "- Diff: +"+report.queries.diff.nodeAdded+" nodes, -"+report.queries.diff.nodeRemoved+" nodes, "+report.queries.diff.nodeModified+" modified; +"+report.queries.diff.edgeAdded+" edges, -"+report.queries.diff.edgeRemoved+" edges.",
  "",
  "## Source-mapped test suites",
  ...capabilityQueries.map(item=>"- **"+(item.capability?.name||item.capability?.id)+"**: "+(item.tests?.length||0)+" suite(s); execution verification remains separate."),
  "",
  "## Open findings",
  ...(report.findings.length?report.findings.map(item=>"- ["+item.severity+"] "+item.code+": "+item.message):["- None."])
].join("\n");
await writeFile(outputPath.replace(/\.json$/,".md"),markdown+"\n","utf8");
process.stdout.write(JSON.stringify({output:outputPath,sha:report.snapshot.sha,capabilities:capabilities.length,unimplemented:report.queries.unimplemented.count,unvalidated:report.queries.unvalidated.count,artifactNodes:artifactNodes.length,diff:report.queries.diff,findings:report.findings},null,2)+"\n");
if(report.findings.some(item=>item.severity==="error"))process.exitCode=1;
