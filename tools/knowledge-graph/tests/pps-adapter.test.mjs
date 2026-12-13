import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {buildGraph} from "../core/engine.mjs";
import {validateGraph} from "../core/validator.mjs";
import {ppsAdapter} from "../adapters/pps.mjs";
import {testsFor,nodesWithoutValidation,capabilitiesWithoutImplementation} from "../core/query.mjs";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../..");
test("P.P.S adapter discovers real repository sources without executing source files",async()=>{
 const {graph,validation}=await buildGraph({project:"pps",repository:"rc3dl/P.P.S",sha:"test-sha",sourceRoot:root,adapters:[ppsAdapter]});
 assert.equal(validation.ok,true,validation.errors.slice(0,12).join("; "));
 assert.ok(graph.nodes.some(n=>n.id==="pps:skill:animate"));
 assert.ok(graph.nodes.some(n=>n.type==="workflow"&&n.path===".github/workflows/skills-audit.yml"));
 assert.ok(graph.nodes.some(n=>n.type==="script"&&n.path===".github/scripts/approval_gate.py"));
 assert.ok(graph.nodes.some(n=>n.type==="component"&&n.path==="src/App.jsx"));
 assert.ok(graph.nodes.some(n=>n.type==="capability"&&n.name==="Published results"));
 assert.ok(graph.nodes.some(n=>n.type==="route"&&n.metadata.routeKey==="inicio"));
 const capabilities=graph.nodes.filter(n=>n.type==="capability");
 assert.equal(capabilities.length,4);
 assert.equal(capabilitiesWithoutImplementation(graph).length,0,"explicit route-to-capability mappings should be observed");
 for(const capability of capabilities){
  const mapped=graph.edges.filter(edge=>edge.type==="validates"&&edge.to===capability.id);
  assert.ok(mapped.length>0,"each capability should expose source-mapped E2E suites: "+capability.id);
  assert.ok(mapped.every(edge=>edge.state==="observed"&&edge.metadata?.executionEvidenceRequired===true&&edge.metadata?.executionVerified===false&&edge.metadata?.liveSupabaseVerified===false));
  assert.ok(testsFor(graph,capability.id).length>0,"tests query should resolve source-mapped suites: "+capability.id);
  assert.ok(nodesWithoutValidation(graph).some(node=>node.id===capability.id),"source-only links must not be promoted to execution-verified coverage");
 }
 const published=capabilities.find(node=>node.metadata.routeKey==="resultados");
 assert.ok(testsFor(graph,published.id).some(node=>node.name.startsWith("Resultados ·")),"Spanish results test names must map to published-results");

 const nameBasedEdges=graph.edges.filter(edge=>edge.source?.rule==="test-suite-name-hint-not-proof-of-coverage");
 assert.ok(nameBasedEdges.every(edge=>edge.type==="related_to"&&edge.state==="inferred"&&edge.metadata?.notAValidation===true));
 assert.equal(graph.edges.filter(edge=>edge.source?.rule==="test-suite-name-hint").length,0);
 assert.equal(graph.edges.filter(edge=>edge.source?.rule==="app-component-capability-hint").length,0);
 assert.ok(graph.nodes.filter(n=>n.type==="file").length>100);
 assert.ok(graph.meta.sha==="test-sha");
 assert.ok(!graph.nodes.some(n=>String(n.path||"").includes(".env")));
});
