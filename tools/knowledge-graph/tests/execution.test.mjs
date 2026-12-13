import test from "node:test";
import assert from "node:assert/strict";
import {createGraph,GraphBuilder} from "../core/builder.mjs";
import {ExecutionEngine,ExecutionRegistry} from "../core/execution.mjs";

function fixture() {
  const graph=createGraph({project:"execution",repository:"fixture/execution",sha:"d".repeat(40)});
  const builder=new GraphBuilder(graph);
  const project=builder.addNode({type:"project",key:"execution",name:"Execution fixture",source:{path:"."}});
  const module=builder.addNode({type:"module",key:"src/module.js",name:"module",source:{path:"src/module.js"}});
  const testNode=builder.addNode({type:"test",key:"tests/module.test.js",name:"module test",source:{path:"tests/module.test.js"}});
  const workflow=builder.addNode({type:"workflow",key:".github/workflows/audit.yml",name:"audit",source:{path:".github/workflows/audit.yml"}});
  const artifact=builder.addNode({type:"artifact",key:"evidence.zip",name:"evidence.zip",source:{path:"artifacts/evidence.zip"}});
  builder.addEdge({from:project.id,to:module.id,type:"contains",source:{path:"src/module.js"}});
  builder.addEdge({from:testNode.id,to:module.id,type:"validates",state:"verified",source:{path:"tests/module.test.js"}});
  builder.addEdge({from:workflow.id,to:artifact.id,type:"produces",state:"observed",source:{path:".github/workflows/audit.yml"}});
  return {graph,module,testNode,workflow,artifact};
}

test("execution plans bind read-only tools to graph identity and supporting relationships",async()=>{
  const {graph,module,workflow}=fixture();
  const engine=new ExecutionEngine(graph);
  const plan=engine.plan([
    {id:"deps",tool:"graph.dependencies",input:{id:module.id,transitive:true}},
    {id:"tests",tool:"graph.testsFor",input:{id:module.id},dependsOn:["deps"]},
    {id:"workflow-artifacts",tool:"graph.artifactsProducedBy",input:{id:workflow.id}}
  ]);
  assert.equal(plan.steps.length,3);
  assert.equal(plan.steps[1].status,"ready");
  assert.ok(plan.steps[1].support.edgeIds.length>0);
  assert.ok(plan.steps[1].support.sourcePaths.includes("tests/module.test.js"));
  const result=await engine.execute(plan);
  assert.equal(result.policy,"read-only-queries-only");
  assert.equal(result.summary.ok,true);
  assert.equal(result.summary.completed,3);
  assert.equal(result.results.find(item=>item.id==="tests").result.tests.length,1);
  assert.equal(result.results.find(item=>item.id==="workflow-artifacts").result.artifacts.length,1);
  assert.match(result.results[0].resultSha256,/^[a-f0-9]{64}$/);
});

test("missing graph references block a plan step and skip dependants",async()=>{
  const {graph}=fixture();
  const engine=new ExecutionEngine(graph),missing="execution:module:missing";
  const plan=engine.plan([
    {id:"missing",tool:"graph.node",input:{id:missing}},
    {id:"downstream",tool:"graph.connections",input:{id:missing},dependsOn:["missing"]}
  ]);
  const result=await engine.execute(plan);
  assert.equal(result.results.find(item=>item.id==="missing").status,"blocked");
  assert.equal(result.results.find(item=>item.id==="downstream").status,"skipped");
  assert.equal(result.summary.ok,false);
});

test("engine rejects unknown tools, invalid inputs, duplicate IDs and cyclic plans",()=>{
  const {graph,module}=fixture(),engine=new ExecutionEngine(graph);
  assert.throws(()=>engine.plan([{id:"bad",tool:"shell.exec",input:{command:"echo unsafe"}}]),/Unregistered/);
  assert.throws(()=>engine.plan([{id:"bad",tool:"graph.dependencies",input:{id:module.id,unexpected:true}}]),/Unknown input field/);
  assert.throws(()=>engine.plan([
    {id:"same",tool:"graph.node",input:{id:module.id}},
    {id:"same",tool:"graph.node",input:{id:module.id}}
  ]),/Duplicate execution step id/);
  assert.throws(()=>engine.plan([
    {id:"first",tool:"graph.node",input:{id:module.id},dependsOn:["second"]},
    {id:"second",tool:"graph.node",input:{id:module.id},dependsOn:["first"]}
  ]),/dependency cycle/);
});

test("execution rejects stale graph identity and tampered plan data",async()=>{
  const {graph,module}=fixture(),engine=new ExecutionEngine(graph);
  const plan=engine.plan([{id:"inspect",tool:"graph.node",input:{id:module.id}}]);
  const tampered={...plan,steps:plan.steps.map(step=>({...step,input:{id:"execution:module:other"}}))};
  await assert.rejects(()=>engine.execute(tampered),/integrity check/);
  graph.meta.sha="e".repeat(40);
  await assert.rejects(()=>engine.execute(plan),/digest is stale/);
});

test("registry is extensible only through explicit handlers and read-only metadata",()=>{
  const registry=new ExecutionRegistry();
  assert.throws(()=>registry.register({id:"invalid"}),/validate\(\) and run\(\)/);
  registry.register({id:"fixture.echo",description:"Read-only fixture tool",validate(input){assert.equal(input.value,"fixed");},run({input}){return {value:input.value};}});
  const {graph}=fixture(),engine=new ExecutionEngine(graph,{registry});
  const plan=engine.plan([{id:"echo",tool:"fixture.echo",input:{value:"fixed"}}]);
  assert.equal(plan.steps[0].mode,"read-only");
  assert.equal(engine.registry.list()[0].id,"fixture.echo");
});
