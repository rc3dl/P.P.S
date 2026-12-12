import test from "node:test";
import assert from "node:assert/strict";
import {createGraph,GraphBuilder} from "../core/builder.mjs";
import {validateGraph} from "../core/validator.mjs";
import {graphDigest,canonicalize,normalizeGraph} from "../core/normalize.mjs";
import {dependencies,shortestPath,testsFor,nodesWithoutValidation,capabilitiesWithoutImplementation} from "../core/query.mjs";
import {diffGraphs} from "../core/diff.mjs";
import {analyzeImpact} from "../core/impact.mjs";
import {createSnapshot,compareSnapshots,evolutionSignals} from "../core/evolution.mjs";
import {directConnections,artifactsProducedBy,evidenceForRelation} from "../core/query.mjs";

function sample(){
 const graph=createGraph({project:"demo",repository:"fixture/demo",sha:"a".repeat(40),runId:1,runAttempt:1});
 const b=new GraphBuilder(graph);
 const project=b.addNode({type:"project",key:"demo",name:"Demo",state:"observed"});
 const component=b.addNode({type:"component",key:"src/App.jsx#App",name:"App",path:"src/App.jsx",state:"observed",source:{path:"src/App.jsx",lineStart:1}});
 const service=b.addNode({type:"module",key:"src/data.js",name:"data",path:"src/data.js",state:"observed"});
 const testNode=b.addNode({type:"test",key:"tests/app.spec.js",name:"app spec",path:"tests/app.spec.js",state:"observed"});
 const capability=b.addNode({type:"capability",key:"browse",name:"Browse",state:"inferred"});
 b.addEdge({from:project.id,to:component.id,type:"contains"});
 b.addEdge({from:component.id,to:service.id,type:"depends_on"});
 b.addEdge({from:testNode.id,to:component.id,type:"validates",state:"verified"});
 b.addEdge({from:component.id,to:capability.id,type:"implements",state:"inferred"});
 return {graph,b,project,component,service,testNode,capability};
}

test("canonical IDs are namespaced, stable and project-independent",()=>{
 const a=createGraph({project:"alpha"}),b=createGraph({project:"beta"});
 assert.equal(new GraphBuilder(a).addNode({type:"skill",key:"animate",name:"animate"}).id,"alpha:skill:animate");
 assert.equal(new GraphBuilder(b).addNode({type:"skill",key:"animate",name:"animate"}).id,"beta:skill:animate");
});

test("builder deduplicates node IDs and rejects edges with missing endpoints",()=>{
 const {graph,b,component}=sample();
 const merged=b.addNode({type:"component",key:"src/App.jsx#App",name:"App",metadata:{tag:"merge"}});
 assert.equal(merged.id,component.id);
 assert.equal(graph.nodes.filter(n=>n.id===component.id).length,1);
 assert.equal(merged.metadata.tag,"merge");
 assert.throws(()=>b.addEdge({from:component.id,to:"missing:module:lost",type:"uses"}),/endpoints/);
});

test("validator checks relation types and dangling endpoints",()=>{
 const {graph}=sample();
 graph.edges[1].type="invalid-relation";
 graph.edges[2].to="missing:module:node";
 const result=validateGraph(graph);
 assert.equal(result.ok,false);
 assert.ok(result.errors.some(x=>x.includes("Unknown relation type")));
 assert.ok(result.errors.some(x=>x.includes("Dangling edge endpoint")));
});

test("cycles are rejected only for selected acyclic semantics",()=>{
 const {graph,b,component,service}=sample();
 b.addEdge({from:service.id,to:component.id,type:"depends_on"});
 assert.ok(validateGraph(graph).errors.some(x=>x.includes("Forbidden cycle in relation depends_on")));
 const allowed=createGraph({project:"cycle"});
 const c=new GraphBuilder(allowed),a=c.addNode({type:"component",key:"a",name:"A"}),d=c.addNode({type:"component",key:"b",name:"B"});
 c.addEdge({from:a.id,to:d.id,type:"related_to",direction:"undirected"});
 c.addEdge({from:d.id,to:a.id,type:"related_to",direction:"undirected"});
 assert.equal(validateGraph(allowed).ok,true);
});

test("queries find transitive dependencies, paths, validations and missing implementation",()=>{
 const {graph,component,service,capability}=sample();
 assert.deepEqual(dependencies(graph,component.id,{transitive:true}).map(x=>x.node.id),[service.id]);
 assert.deepEqual(shortestPath(graph,component.id,service.id),[component.id,service.id]);
 assert.equal(testsFor(graph,component.id).length,1);
 assert.deepEqual(nodesWithoutValidation(graph).filter(n=>n.id===component.id),[]);
 assert.ok(capabilitiesWithoutImplementation(graph).some(n=>n.id===capability.id));
});

test("diff and impact distinguish direct and indirect changes",()=>{
 const a=sample(),before=createSnapshot(a.graph);
 const newNode=a.b.addNode({type:"script",key:"scripts/new.mjs",name:"new"});
 a.b.addEdge({from:a.component.id,to:newNode.id,type:"uses"});
 a.graph.meta.sha="b".repeat(40);
 const after=createSnapshot(a.graph),diff=diffGraphs(before.graph,after.graph);
 assert.deepEqual(diff.nodes.added,[newNode.id]);
 assert.equal(diff.edges.added.length,1);
 const impact=analyzeImpact(a.graph,[a.component.id]);
 assert.ok(impact.affected.some(x=>x.id===newNode.id&&x.classification==="indirect"));
 assert.deepEqual(compareSnapshots(before,after).diff.nodes.added,[newNode.id]);
});

test("canonical digest ignores volatile timestamps and input ordering",()=>{
 const graph=sample().graph;
 graph.generated_at="volatile-one";
 const first=graphDigest(graph);
 graph.generated_at="volatile-two";
 const reversed=normalizeGraph(graph);
 reversed.nodes.reverse();reversed.edges.reverse();
 assert.equal(graphDigest(graph),first);
 assert.equal(graphDigest(reversed),first);
 assert.equal(canonicalize({b:1,a:2}),canonicalize({a:2,b:1}));
});

test("query layer exposes directed connections, workflow artifacts and relation evidence",()=>{
 const graph=createGraph({project:"ops"}),builder=new GraphBuilder(graph);
 const workflow=builder.addNode({type:"workflow",key:"ci",name:"CI"});
 const job=builder.addNode({type:"job",key:"ci#test",name:"test"});
 const artifact=builder.addNode({type:"artifact",key:"report",name:"report"});
 builder.addEdge({from:workflow.id,to:job.id,type:"contains"});
 const produced=builder.addEdge({from:job.id,to:artifact.id,type:"produces",source:{path:".github/workflows/ci.yml",adapter:"yaml-actions"}});
 assert.equal(directConnections(graph,workflow.id,{direction:"out"}).length,1);
 assert.deepEqual(artifactsProducedBy(graph,workflow.id).map(n=>n.id),[artifact.id]);
 assert.deepEqual(evidenceForRelation(graph,produced.id),[produced.source]);
});

test("evolution engine proposes work without upgrading inferred findings to verified",()=>{
 const {graph,capability}=sample();
 const signals=evolutionSignals(graph,validateGraph(graph));
 assert.ok(signals.proposals.some(p=>p.type==="identify-implementation"&&p.target===capability.id));
 assert.ok(signals.proposals.every(p=>p.state==="proposed"));
 assert.ok(signals.capabilitiesWithoutImplementation.includes(capability.id));
});

test("indexed builder and iterative graph algorithms handle a 3,000-node chain",()=>{
 const count=3000;
 const graph=createGraph({project:"stress",repository:"fixture/stress",sha:"c".repeat(40)});
 const builder=new GraphBuilder(graph);
 const nodes=[];
 for(let index=0;index<count;index++) {
  nodes.push(builder.addNode({type:"module",key:"module-"+index,name:"module-"+index,state:"observed",source:{path:"module-"+index+".js"}}));
 }
 for(let index=1;index<count;index++) {
  builder.addEdge({from:nodes[index-1].id,to:nodes[index].id,type:"depends_on"});
 }
 for(let index=0;index<100;index++) builder.addSource({path:"source-"+index+".js"});
 assert.equal(graph.nodes.length,count);
 assert.equal(graph.edges.length,count-1);
 assert.equal(graph.sources.length,100);
 assert.equal(dependencies(graph,nodes[0].id,{transitive:true}).length,count-1);
 assert.equal(shortestPath(graph,nodes[0].id,nodes[count-1].id).length,count);
 assert.equal(analyzeImpact(graph,[nodes[Math.floor(count/2)].id]).affected.length,count);
 const validation=validateGraph(graph);
 assert.equal(validation.ok,true,validation.errors.slice(0,3).join("; "));
});

test("shortestPath handles self paths and missing directed routes",()=>{
 const {graph,component,service}=sample();
 assert.deepEqual(shortestPath(graph,component.id,component.id),[component.id]);
 const isolated=new GraphBuilder(graph).addNode({type:"module",key:"isolated",name:"isolated",state:"observed"});
 assert.equal(shortestPath(graph,service.id,isolated.id),null);
});
