import test from "node:test";
import assert from "node:assert/strict";
import {createGraph,GraphBuilder} from "../core/builder.mjs";
import {createSnapshot} from "../core/evolution.mjs";
import {diffGraphs} from "../core/diff.mjs";
import {analyzeImpact} from "../core/impact.mjs";

test("fixture component evolution produces reproducible snapshots, diff and impact",()=>{
 const graph=createGraph({project:"fixture-js",repository:"local/fixture-js",sha:"a".repeat(40),runId:12,runAttempt:1});
 const builder=new GraphBuilder(graph);
 const project=builder.addNode({type:"project",key:"fixture-js",name:"fixture-js"});
 const module=builder.addNode({type:"module",key:"src/index.js",name:"src/index.js"});
 const component=builder.addNode({type:"component",key:"src/App.jsx#App",name:"App"});
 builder.addEdge({from:project.id,to:module.id,type:"contains"});
 builder.addEdge({from:module.id,to:component.id,type:"contains"});
 const snapshotA=createSnapshot(graph);
 const testNode=builder.addNode({type:"test",key:"tests/app.test.mjs",name:"App test"});
 builder.addEdge({from:testNode.id,to:component.id,type:"validates",state:"verified"});
 graph.meta.sha="b".repeat(40);
 const snapshotB=createSnapshot(graph);
 const diff=diffGraphs(snapshotA.graph,snapshotB.graph);
 assert.deepEqual(diff.nodes.added,[testNode.id]);
 assert.equal(analyzeImpact(graph,[component.id]).recommendedTests.length,1);
 assert.equal(createSnapshot(graph).digest,snapshotB.digest);
});
