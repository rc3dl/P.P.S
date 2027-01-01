#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildGraph } from "./core/engine.mjs";
import { writeGraphPackage } from "./core/export.mjs";
import { diffGraphs } from "./core/diff.mjs";
import { analyzeImpact,dependentsOf } from "./core/impact.mjs";
import { evolutionSignals } from "./core/evolution.mjs";
import { dependencies,getNode,shortestPath,nodesWithoutValidation,capabilitiesWithoutImplementation,directConnections,testsFor,artifactsProducedBy,evidenceForRelation } from "./core/query.mjs";
import { ExecutionEngine } from "./core/execution.mjs";
import { createGenericRepositoryAdapter } from "./adapters/generic.mjs";

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../");
function parseArgs(values){
  const result={_:[]};
  for(let i=0;i<values.length;i++){
    const item=values[i];
    if(!item.startsWith("--")){result._.push(item);continue;}
    const key=item.slice(2),value=values[i+1];
    if(value&&!value.startsWith("--")){result[key]=value;i++;}else result[key]=true;
  }
  return result;
}
async function readJson(file){return JSON.parse(await fs.readFile(file,"utf8"));}
function print(value){process.stdout.write(JSON.stringify(value,null,2)+"\n");}
// Full JSON for this repository runs to hundreds of KB; --brief keeps the answer readable by a chat agent.
function printBrief(title,nodes,options){
  const limit=Math.max(1,Number(options.limit)||30);
  const lines=nodes.slice(0,limit).map(node=>"- "+node.type+" "+(node.path||node.name)+(node.path&&node.type!=="file"?" ("+node.name+")":""));
  const more=nodes.length>limit?["... "+(nodes.length-limit)+" más; usa --limit N"]:[];
  process.stdout.write([title+": "+nodes.length,...lines,...more].join("\n")+"\n");
}
function resolveId(graph,value){
  if(graph.nodes.some(node=>node.id===value))return value;
  const matches=graph.nodes.filter(node=>node.type==="file"&&node.path===value);
  if(matches.length===1)return matches[0].id;
  throw new Error("No node or file matches: "+value);
}
async function build(options){
  const root=path.resolve(options.root||ROOT),project=String(options.project||"engineering-system");
  const output=path.resolve(options.out||"artifacts/knowledge-graph");
  const previous=options.previous?await readJson(path.resolve(options.previous)):null;
  const adapter=createGenericRepositoryAdapter({project,repository:options.repository||""});
  const {graph,validation}=await buildGraph({
    project,repository:options.repository||process.env.GITHUB_REPOSITORY||"",
    sha:options.sha||process.env.GITHUB_SHA||"",runId:options["run-id"]||process.env.GITHUB_RUN_ID||null,
    runAttempt:Number(options["run-attempt"]||process.env.GITHUB_RUN_ATTEMPT||0)||null,
    sourceRoot:root,adapters:[adapter]
  });
  if(!validation.ok){print({status:"invalid",validation});process.exitCode=1;return;}
  let diff=null,impact=null;
  if(previous?.graph){
    diff=diffGraphs(previous.graph,graph);
    const changed=[...diff.nodes.added,...diff.nodes.modified.map(x=>x.id),...diff.edges.added];
    impact=analyzeImpact(graph,changed);
  }
  const unvalidated=nodesWithoutValidation(graph),unimplemented=capabilitiesWithoutImplementation(graph);
  const evolution=evolutionSignals(graph,validation);
  const dimensions={structural:0,functional:0,operational:0,evidence:0};
  const byType={};let capabilityCount=0;
  for(const node of graph.nodes){
    if(Object.hasOwn(dimensions,node.dimension))dimensions[node.dimension]+=1;
    byType[node.type]=(byType[node.type]||0)+1;
    if(node.type==="capability")capabilityCount+=1;
  }
  const inventory={
    nodeCount:graph.nodes.length,edgeCount:graph.edges.length,sourceCount:graph.sources.length,
    dimensions,byType:Object.fromEntries(Object.entries(byType).sort(([a],[b])=>a.localeCompare(b))),
    skippedSources:graph.findings.filter(x=>x.code==="source-excluded").length
  };
  const summary=await writeGraphPackage(graph,output,{
    validation,diff,impact,inventory,
    capabilities:{total:capabilityCount,items:graph.nodes.filter(n=>n.type==="capability"),withoutImplementation:unimplemented.map(n=>n.id)},
    coverage:{nodesWithoutValidation:unvalidated.map(n=>n.id)},evolution
  });
  print({status:"built",output,summary,validation:{ok:validation.ok,warnings:validation.warnings.length,errors:validation.errors.length},digest:summary.digest,inventory});
}
async function query(options){
  const graph=await readJson(path.resolve(options.graph||"artifacts/knowledge-graph/graph.json")),id=options.id;
  if(options.action==="deps")return print({node:getNode(graph,id),dependencies:dependencies(graph,id,{transitive:options.transitive===true})});
  if(options.action==="connections")return print({node:getNode(graph,id),connections:directConnections(graph,id,{direction:options.direction||"both"})});
  if(options.action==="tests")return print({node:getNode(graph,id),validatingTests:testsFor(graph,id)});
  if(options.action==="artifacts")return print({node:getNode(graph,id),artifacts:artifactsProducedBy(graph,id)});
  if(options.action==="evidence")return print({relation:options.relation,evidence:evidenceForRelation(graph,options.relation)});
  if(options.action==="path")return print({path:shortestPath(graph,id,options.to),from:id,to:options.to});
  if(options.action==="unvalidated")return options.brief?printBrief("unvalidated",nodesWithoutValidation(graph),options):print(nodesWithoutValidation(graph));
  if(options.action==="unimplemented")return options.brief?printBrief("unimplemented",capabilitiesWithoutImplementation(graph),options):print(capabilitiesWithoutImplementation(graph));
  if(options.action==="node")return print({node:getNode(graph,id),edges:graph.edges.filter(e=>e.from===id||e.to===id)});
  throw new Error("query --action node|connections|deps|tests|artifacts|evidence|path|unvalidated|unimplemented required");
}
async function planExecution(options){
  if(!options.request)throw new Error("plan requires --request requests.json");
  const graph=await readJson(path.resolve(options.graph||"artifacts/knowledge-graph/graph.json"));
  const requests=await readJson(path.resolve(options.request));
  const plan=new ExecutionEngine(graph).plan(Array.isArray(requests)?requests:requests.steps);
  if(options.out)await fs.writeFile(path.resolve(options.out),JSON.stringify(plan,null,2)+"\n","utf8");
  print(plan);
}
async function executePlan(options){
  if(!options.plan)throw new Error("execute requires --plan plan.json");
  const graph=await readJson(path.resolve(options.graph||"artifacts/knowledge-graph/graph.json"));
  const plan=await readJson(path.resolve(options.plan));
  const result=await new ExecutionEngine(graph).execute(plan);
  if(options.out)await fs.writeFile(path.resolve(options.out),JSON.stringify(result,null,2)+"\n","utf8");
  print(result);if(!result.summary.ok)process.exitCode=1;
}
async function impact(options){
  const graph=await readJson(path.resolve(options.graph||"artifacts/knowledge-graph/graph.json"));
  const changed=String(options.changed||"").split(",").filter(Boolean).map(value=>resolveId(graph,value));
  if(!options.brief)return print(analyzeImpact(graph,changed));
  const dependents=dependentsOf(graph,changed);
  const isTest=node=>node.type.startsWith("test")||/(^|\/)test[-_]|[._-](test|spec)\.[a-z]+$/.test(node.path||"");
  printBrief("Dependen de esto",dependents.filter(node=>!isTest(node)),options);
  printBrief("Pruebas relacionadas",dependents.filter(isTest),options);
}
async function diff(options){
  const before=await readJson(path.resolve(options.before)),after=await readJson(path.resolve(options.after));
  const result=diffGraphs(before.graph||before,after.graph||after);
  if(options.out)await fs.writeFile(path.resolve(options.out),JSON.stringify(result,null,2)+"\n","utf8");
  print(result);
}
async function serve(options){
  const {startViewerServer}=await import("./viewer/server.mjs");
  const server=await startViewerServer({graphPath:path.resolve(options.graph||"artifacts/knowledge-graph/graph.json"),outDir:path.resolve(options.out||"tools/knowledge-graph/viewer/dist"),port:Number(options.port||4174),host:"127.0.0.1"});
  print({status:"serving",url:server.url,localOnly:true});
}
const args=parseArgs(process.argv.slice(2)),command=args._[0];
try{
  if(command==="build")await build(args);
  else if(command==="query")await query(args);
  else if(command==="plan")await planExecution(args);
  else if(command==="execute")await executePlan(args);
  else if(command==="impact")await impact(args);
  else if(command==="diff")await diff(args);
  else if(command==="serve")await serve(args);
  else if(command==="help"||!command)process.stdout.write("KGE commands: build [--root . --project engineering-system --out artifacts/knowledge-graph --sha SHA --run-id ID --run-attempt N] | query --action node|connections|deps|tests|artifacts|evidence|path|unvalidated|unimplemented --graph PATH --id ID [--to ID] [--brief --limit N] | plan --graph PATH --request requests.json [--out plan.json] | execute --graph PATH --plan plan.json [--out result.json] | diff --before SNAPSHOT --after SNAPSHOT [--out FILE] | impact --graph PATH --changed ID_OR_FILE[,ID_OR_FILE] | serve --graph FILE --out viewer/dist --port 4174\n");
  else throw new Error("Unknown command: "+command);
}catch(error){process.stderr.write("KGE ERROR: "+String(error.stack||error)+"\n");process.exitCode=1;}
